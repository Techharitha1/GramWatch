CREATE TABLE officers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT officers_employee_id_valid
    CHECK (
      employee_id = BTRIM(employee_id)
      AND CHAR_LENGTH(employee_id) BETWEEN 1 AND 64
    ),
  CONSTRAINT officers_password_hash_valid
    CHECK (
      password_hash = BTRIM(password_hash)
      AND CHAR_LENGTH(password_hash) BETWEEN 1 AND 255
    )
);

CREATE TABLE complaints (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_reference TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  original_language TEXT NOT NULL,
  citizen_mobile_number TEXT NOT NULL,
  location_details TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'submitted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT complaints_public_reference_valid
    CHECK (
      public_reference = BTRIM(public_reference)
      AND CHAR_LENGTH(public_reference) BETWEEN 8 AND 64
    ),
  CONSTRAINT complaints_category_valid
    CHECK (
      category = BTRIM(category)
      AND CHAR_LENGTH(category) BETWEEN 1 AND 100
    ),
  CONSTRAINT complaints_description_valid
    CHECK (
      description = BTRIM(description)
      AND CHAR_LENGTH(description) BETWEEN 1 AND 5000
    ),
  CONSTRAINT complaints_original_language_valid
    CHECK (original_language IN ('en', 'te')),
  CONSTRAINT complaints_mobile_number_valid
    CHECK (citizen_mobile_number ~ '^\+?[1-9][0-9]{6,14}$'),
  CONSTRAINT complaints_location_details_valid
    CHECK (
      location_details = BTRIM(location_details)
      AND CHAR_LENGTH(location_details) BETWEEN 1 AND 1000
    ),
  CONSTRAINT complaints_latitude_valid
    CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CONSTRAINT complaints_longitude_valid
    CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  CONSTRAINT complaints_coordinates_paired
    CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CONSTRAINT complaints_photo_url_valid
    CHECK (
      photo_url IS NULL
      OR (
        photo_url = BTRIM(photo_url)
        AND CHAR_LENGTH(photo_url) BETWEEN 1 AND 2048
        AND photo_url ~ '^https?://'
      )
    ),
  CONSTRAINT complaints_status_valid
    CHECK (
      status IN (
        'submitted',
        'under_review',
        'in_progress',
        'resolved',
        'closed',
        'rejected'
      )
    )
);

CREATE TABLE complaint_status_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  complaint_reference TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  update_note TEXT NOT NULL,
  officer_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT complaint_status_history_complaint_fk
    FOREIGN KEY (complaint_reference)
    REFERENCES complaints (public_reference)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT complaint_status_history_officer_fk
    FOREIGN KEY (officer_id)
    REFERENCES officers (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT complaint_status_history_previous_status_valid
    CHECK (
      previous_status IS NULL
      OR previous_status IN (
        'submitted',
        'under_review',
        'in_progress',
        'resolved',
        'closed',
        'rejected'
      )
    ),
  CONSTRAINT complaint_status_history_new_status_valid
    CHECK (
      new_status IN (
        'submitted',
        'under_review',
        'in_progress',
        'resolved',
        'closed',
        'rejected'
      )
    ),
  CONSTRAINT complaint_status_history_note_valid
    CHECK (
      update_note = BTRIM(update_note)
      AND CHAR_LENGTH(update_note) BETWEEN 1 AND 2000
    )
);

CREATE INDEX complaints_status_created_at_idx
  ON complaints (status, created_at DESC);

CREATE INDEX complaints_created_at_idx
  ON complaints (created_at DESC);

CREATE INDEX complaint_status_history_reference_created_at_idx
  ON complaint_status_history (complaint_reference, created_at DESC);

CREATE INDEX complaint_status_history_officer_id_idx
  ON complaint_status_history (officer_id)
  WHERE officer_id IS NOT NULL;
