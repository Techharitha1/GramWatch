CREATE TABLE project_expenditures (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id BIGINT NOT NULL,
  entry_type TEXT NOT NULL,
  amount_spent_inr NUMERIC(16, 2) NOT NULL,
  original_expenditure_id BIGINT,
  expenditure_date DATE NOT NULL,
  purpose TEXT NOT NULL,
  voucher_reference TEXT,
  recorded_by_officer_id BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT project_expenditures_project_fk
    FOREIGN KEY (project_id)
    REFERENCES public_works_projects (id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  CONSTRAINT project_expenditures_officer_fk
    FOREIGN KEY (recorded_by_officer_id)
    REFERENCES officers (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT project_expenditures_project_id_id_unique
    UNIQUE (project_id, id),
  CONSTRAINT project_expenditures_original_same_project_fk
    FOREIGN KEY (project_id, original_expenditure_id)
    REFERENCES project_expenditures (project_id, id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT project_expenditures_entry_valid
    CHECK (
      (entry_type = 'original'
        AND original_expenditure_id IS NULL
        AND amount_spent_inr > 0)
      OR
      (entry_type = 'reversal'
        AND original_expenditure_id IS NOT NULL
        AND amount_spent_inr < 0)
      OR
      (entry_type = 'adjustment'
        AND original_expenditure_id IS NOT NULL
        AND amount_spent_inr <> 0)
    ),
  CONSTRAINT project_expenditures_purpose_valid
    CHECK (
      purpose = BTRIM(purpose)
      AND CHAR_LENGTH(purpose) BETWEEN 1 AND 2000
    ),
  CONSTRAINT project_expenditures_voucher_valid
    CHECK (
      voucher_reference IS NULL
      OR (
        voucher_reference = BTRIM(voucher_reference)
        AND CHAR_LENGTH(voucher_reference) BETWEEN 1 AND 120
      )
    )
);

CREATE FUNCTION gramwatch_guard_project_expenditure_entries()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    referenced_entry_type TEXT;
    original_amount NUMERIC(16, 2);
    existing_reversal_amount NUMERIC(16, 2);
BEGIN
    IF TG_OP <> 'INSERT' THEN
      RAISE EXCEPTION
        'Project expenditure entries are immutable; record a correction instead.'
        USING ERRCODE = '55000';
    END IF;

    IF NEW.entry_type IN ('reversal', 'adjustment') THEN
      SELECT entry_type, amount_spent_inr
      INTO referenced_entry_type, original_amount
      FROM project_expenditures
      WHERE project_id = NEW.project_id
        AND id = NEW.original_expenditure_id
      FOR UPDATE;

      IF referenced_entry_type IS DISTINCT FROM 'original' THEN
        RAISE EXCEPTION
          'Corrections must reference an original expenditure in the same project.'
          USING ERRCODE = '23514';
      END IF;

      IF NEW.entry_type = 'reversal' THEN
        SELECT COALESCE(SUM(ABS(amount_spent_inr)), 0)
        INTO existing_reversal_amount
        FROM project_expenditures
        WHERE project_id = NEW.project_id
          AND original_expenditure_id = NEW.original_expenditure_id
          AND entry_type = 'reversal';

        IF existing_reversal_amount + ABS(NEW.amount_spent_inr) > original_amount THEN
          RAISE EXCEPTION
            'Cumulative reversals cannot exceed the original expenditure amount.'
            USING ERRCODE = '23514';
        END IF;
      END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER project_expenditures_immutable_and_reference_valid
    BEFORE INSERT OR UPDATE OR DELETE
    ON project_expenditures
    FOR EACH ROW
    EXECUTE FUNCTION gramwatch_guard_project_expenditure_entries();

CREATE TABLE project_progress_updates (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id BIGINT NOT NULL,
  completion_percentage NUMERIC(5, 2) NOT NULL,
  update_date DATE NOT NULL,
  work_completed_description TEXT NOT NULL,
  remaining_work_description TEXT NOT NULL,
  reported_by_officer_id BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT project_progress_updates_project_fk
    FOREIGN KEY (project_id)
    REFERENCES public_works_projects (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT project_progress_updates_officer_fk
    FOREIGN KEY (reported_by_officer_id)
    REFERENCES officers (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT project_progress_updates_percentage_valid
    CHECK (completion_percentage BETWEEN 0 AND 100),
  CONSTRAINT project_progress_updates_completed_description_valid
    CHECK (
      work_completed_description = BTRIM(work_completed_description)
      AND CHAR_LENGTH(work_completed_description) BETWEEN 1 AND 5000
    ),
  CONSTRAINT project_progress_updates_remaining_description_valid
    CHECK (
      remaining_work_description = BTRIM(remaining_work_description)
      AND CHAR_LENGTH(remaining_work_description) BETWEEN 1 AND 5000
    )
);

CREATE TABLE project_milestones (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id BIGINT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  planned_completion_date DATE NOT NULL,
  actual_completion_date DATE,
  status TEXT NOT NULL DEFAULT 'planned',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT project_milestones_project_fk
    FOREIGN KEY (project_id)
    REFERENCES public_works_projects (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT project_milestones_title_valid
    CHECK (
      title = BTRIM(title)
      AND CHAR_LENGTH(title) BETWEEN 1 AND 200
    ),
  CONSTRAINT project_milestones_description_valid
    CHECK (
      description = BTRIM(description)
      AND CHAR_LENGTH(description) BETWEEN 1 AND 2000
    ),
  CONSTRAINT project_milestones_status_valid
    CHECK (status IN ('planned', 'in_progress', 'completed', 'delayed')),
  CONSTRAINT project_milestones_completion_date_valid
    CHECK (
      (status = 'completed' AND actual_completion_date IS NOT NULL)
      OR (status <> 'completed' AND actual_completion_date IS NULL)
    )
);

CREATE INDEX project_expenditures_project_date_idx
  ON project_expenditures (project_id, expenditure_date DESC, id DESC);

CREATE INDEX project_expenditures_officer_idx
  ON project_expenditures (recorded_by_officer_id);

CREATE INDEX project_expenditures_original_idx
  ON project_expenditures (project_id, original_expenditure_id)
  WHERE original_expenditure_id IS NOT NULL;

CREATE INDEX project_progress_updates_project_date_idx
  ON project_progress_updates (project_id, update_date DESC, id DESC);

CREATE INDEX project_progress_updates_officer_idx
  ON project_progress_updates (reported_by_officer_id);

CREATE INDEX project_milestones_project_status_date_idx
  ON project_milestones (project_id, status, planned_completion_date);
