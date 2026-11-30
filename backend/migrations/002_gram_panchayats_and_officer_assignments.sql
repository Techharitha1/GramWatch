CREATE TABLE gram_panchayats (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT gram_panchayats_code_valid
    CHECK (
      code = BTRIM(code)
      AND CHAR_LENGTH(code) BETWEEN 1 AND 64
    ),
  CONSTRAINT gram_panchayats_name_valid
    CHECK (
      name = BTRIM(name)
      AND CHAR_LENGTH(name) BETWEEN 1 AND 160
    ),
  CONSTRAINT gram_panchayats_district_valid
    CHECK (
      district = BTRIM(district)
      AND CHAR_LENGTH(district) BETWEEN 1 AND 120
    ),
  CONSTRAINT gram_panchayats_state_valid
    CHECK (
      state = BTRIM(state)
      AND CHAR_LENGTH(state) BETWEEN 1 AND 120
    )
);

CREATE TABLE villages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  gram_panchayat_id BIGINT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT villages_gram_panchayat_fk
    FOREIGN KEY (gram_panchayat_id)
    REFERENCES gram_panchayats (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT villages_gram_panchayat_code_unique
    UNIQUE (gram_panchayat_id, code),
  CONSTRAINT villages_code_valid
    CHECK (
      code = BTRIM(code)
      AND CHAR_LENGTH(code) BETWEEN 1 AND 64
    ),
  CONSTRAINT villages_name_valid
    CHECK (
      name = BTRIM(name)
      AND CHAR_LENGTH(name) BETWEEN 1 AND 160
    )
);

CREATE TABLE officer_gram_panchayat_assignments (
  officer_id BIGINT NOT NULL,
  gram_panchayat_id BIGINT NOT NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT officer_gram_panchayat_assignments_pk
    PRIMARY KEY (officer_id, gram_panchayat_id),
  CONSTRAINT officer_gram_panchayat_assignments_officer_fk
    FOREIGN KEY (officer_id)
    REFERENCES officers (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT officer_gram_panchayat_assignments_gram_panchayat_fk
    FOREIGN KEY (gram_panchayat_id)
    REFERENCES gram_panchayats (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
);

CREATE INDEX gram_panchayats_district_name_idx
  ON gram_panchayats (district, name);

CREATE INDEX villages_name_idx
  ON villages (name);

CREATE INDEX officer_gram_panchayat_assignments_gram_panchayat_id_idx
  ON officer_gram_panchayat_assignments (gram_panchayat_id, officer_id);
