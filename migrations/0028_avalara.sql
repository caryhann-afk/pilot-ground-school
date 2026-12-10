-- Avalara 1099 & W-9. W-9s are requested and stored by Avalara; this site keeps only the Avalara form id, when it was
-- requested, and the IRS TIN-match status. It never stores a TIN, SSN, or address from a W-9.
ALTER TABLE users ADD COLUMN avalara_w9_id TEXT;
ALTER TABLE users ADD COLUMN w9_requested_at INTEGER;
ALTER TABLE users ADD COLUMN w9_tin_status TEXT;
CREATE TABLE tax_forms (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  instructor_id    INTEGER NOT NULL REFERENCES users(id),
  tax_year         INTEGER NOT NULL,
  form_type        TEXT NOT NULL DEFAULT '1099-NEC',
  amount_cents     INTEGER NOT NULL,
  avalara_form_id  TEXT,
  created_at       INTEGER NOT NULL,
  created_by       INTEGER REFERENCES users(id),
  UNIQUE (instructor_id, tax_year, form_type)
);
