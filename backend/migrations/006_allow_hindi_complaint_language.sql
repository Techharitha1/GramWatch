ALTER TABLE complaints
  DROP CONSTRAINT complaints_original_language_valid;

ALTER TABLE complaints
  ADD CONSTRAINT complaints_original_language_valid
  CHECK (original_language IN ('en', 'te', 'hi')) NOT VALID;

ALTER TABLE complaints
  VALIDATE CONSTRAINT complaints_original_language_valid;
