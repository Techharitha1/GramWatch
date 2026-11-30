CREATE TABLE project_inspections (
  inspection_reference UUID PRIMARY KEY,
  project_id BIGINT NOT NULL,
  inspecting_officer_id BIGINT NOT NULL,
  inspection_date DATE NOT NULL,
  field_observations TEXT NOT NULL,
  discrepancy_found BOOLEAN NOT NULL,
  discrepancy_details TEXT,
  recommended_corrective_action TEXT NOT NULL,
  follow_up_required BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT project_inspections_project_fk
    FOREIGN KEY (project_id)
    REFERENCES public_works_projects (id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  CONSTRAINT project_inspections_officer_fk
    FOREIGN KEY (inspecting_officer_id)
    REFERENCES officers (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT project_inspections_observations_valid
    CHECK (
      field_observations = BTRIM(field_observations)
      AND CHAR_LENGTH(field_observations) BETWEEN 1 AND 5000
    ),
  CONSTRAINT project_inspections_discrepancy_details_valid
    CHECK (
      (
        discrepancy_found
        AND discrepancy_details IS NOT NULL
        AND discrepancy_details = BTRIM(discrepancy_details)
        AND CHAR_LENGTH(discrepancy_details) BETWEEN 1 AND 2000
      )
      OR
      (NOT discrepancy_found AND discrepancy_details IS NULL)
    ),
  CONSTRAINT project_inspections_corrective_action_valid
    CHECK (
      recommended_corrective_action = BTRIM(recommended_corrective_action)
      AND CHAR_LENGTH(recommended_corrective_action) BETWEEN 1 AND 2000
    )
);

CREATE INDEX project_inspections_project_date_idx
  ON project_inspections (project_id, inspection_date DESC, created_at DESC);

CREATE INDEX project_inspections_officer_created_idx
  ON project_inspections (inspecting_officer_id, created_at DESC);

CREATE FUNCTION gramwatch_guard_project_inspections_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION
      'Inspection records are immutable; record a correction or subsequent visit instead.'
      USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER project_inspections_immutable
  BEFORE UPDATE OR DELETE
  ON project_inspections
  FOR EACH ROW
  EXECUTE FUNCTION gramwatch_guard_project_inspections_immutable();
