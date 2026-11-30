ALTER TABLE complaints
  ADD COLUMN project_id BIGINT;

ALTER TABLE complaints
  ADD CONSTRAINT complaints_project_fk
  FOREIGN KEY (project_id)
  REFERENCES public_works_projects (id)
  ON UPDATE RESTRICT
  ON DELETE RESTRICT;

CREATE INDEX complaints_project_created_at_idx
  ON complaints (project_id, created_at DESC)
  WHERE project_id IS NOT NULL;
