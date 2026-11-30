CREATE TABLE public_works_projects (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_reference TEXT NOT NULL UNIQUE,
  project_name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  location_details TEXT NOT NULL,
  sanctioned_budget_inr NUMERIC(16, 2) NOT NULL,
  contractor_name TEXT,
  start_date DATE NOT NULL,
  expected_completion_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_officer_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT public_works_projects_reference_valid
    CHECK (
      public_reference = BTRIM(public_reference)
      AND CHAR_LENGTH(public_reference) BETWEEN 8 AND 64
    ),
  CONSTRAINT public_works_projects_name_valid
    CHECK (
      project_name = BTRIM(project_name)
      AND CHAR_LENGTH(project_name) BETWEEN 1 AND 200
    ),
  CONSTRAINT public_works_projects_category_valid
    CHECK (
      category = BTRIM(category)
      AND CHAR_LENGTH(category) BETWEEN 1 AND 100
    ),
  CONSTRAINT public_works_projects_description_valid
    CHECK (
      description = BTRIM(description)
      AND CHAR_LENGTH(description) BETWEEN 1 AND 5000
    ),
  CONSTRAINT public_works_projects_location_valid
    CHECK (
      location_details = BTRIM(location_details)
      AND CHAR_LENGTH(location_details) BETWEEN 1 AND 1000
    ),
  CONSTRAINT public_works_projects_budget_valid
    CHECK (sanctioned_budget_inr > 0),
  CONSTRAINT public_works_projects_contractor_valid
    CHECK (
      contractor_name IS NULL
      OR (
        contractor_name = BTRIM(contractor_name)
        AND CHAR_LENGTH(contractor_name) BETWEEN 1 AND 200
      )
    ),
  CONSTRAINT public_works_projects_dates_valid
    CHECK (expected_completion_date >= start_date),
  CONSTRAINT public_works_projects_status_valid
    CHECK (
      status IN ('planned', 'in_progress', 'completed', 'on_hold', 'cancelled')
    ),
  CONSTRAINT public_works_projects_created_by_officer_fk
    FOREIGN KEY (created_by_officer_id)
    REFERENCES officers (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
);

CREATE TABLE project_villages (
  project_id BIGINT NOT NULL,
  village_id BIGINT NOT NULL,
  CONSTRAINT project_villages_pk
    PRIMARY KEY (project_id, village_id),
  CONSTRAINT project_villages_project_fk
    FOREIGN KEY (project_id)
    REFERENCES public_works_projects (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT project_villages_village_fk
    FOREIGN KEY (village_id)
    REFERENCES villages (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
);

CREATE TABLE project_activity_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_reference TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_description TEXT NOT NULL,
  event_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  actor_type TEXT NOT NULL,
  officer_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT project_activity_events_project_fk
    FOREIGN KEY (project_reference)
    REFERENCES public_works_projects (public_reference)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT project_activity_events_officer_fk
    FOREIGN KEY (officer_id)
    REFERENCES officers (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT project_activity_events_type_valid
    CHECK (
      event_type = BTRIM(event_type)
      AND event_type ~ '^[a-z][a-z0-9_]{0,63}$'
    ),
  CONSTRAINT project_activity_events_description_valid
    CHECK (
      event_description = BTRIM(event_description)
      AND CHAR_LENGTH(event_description) BETWEEN 1 AND 2000
    ),
  CONSTRAINT project_activity_events_details_valid
    CHECK (JSONB_TYPEOF(event_details) = 'object'),
  CONSTRAINT project_activity_events_actor_valid
    CHECK (
      (actor_type = 'officer' AND officer_id IS NOT NULL)
      OR (actor_type IN ('citizen', 'system') AND officer_id IS NULL)
    )
);

CREATE INDEX public_works_projects_category_status_idx
  ON public_works_projects (category, status);

CREATE INDEX public_works_projects_status_completion_idx
  ON public_works_projects (status, expected_completion_date);

CREATE INDEX public_works_projects_created_at_idx
  ON public_works_projects (created_at DESC);

CREATE INDEX public_works_projects_created_by_officer_id_idx
  ON public_works_projects (created_by_officer_id)
  WHERE created_by_officer_id IS NOT NULL;

CREATE INDEX project_villages_village_project_idx
  ON project_villages (village_id, project_id);

CREATE INDEX project_activity_events_project_created_idx
  ON project_activity_events (project_reference, created_at DESC, id DESC);

CREATE INDEX project_activity_events_officer_id_idx
  ON project_activity_events (officer_id)
  WHERE officer_id IS NOT NULL;
