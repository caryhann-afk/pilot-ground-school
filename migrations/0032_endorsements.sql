-- Knowledge test endorsements (AC 61-65K A.86 home-study review, and A.77 retesting after failure).
-- Each row is one endorsement page. It is also the instructor's record under 14 CFR 61.189(d).
CREATE TABLE endorsements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  end_no TEXT NOT NULL UNIQUE,          -- PE-2026-XXXXXXXX (SAMPLE-E-… for practice students)
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,                   -- 'knowledge' or 'retest'
  student_name TEXT NOT NULL,           -- legal name as the student confirmed it
  test_name TEXT NOT NULL,
  instructor_id INTEGER,
  instructor_name TEXT,
  instructor_cert TEXT,                 -- certificate number as printed, e.g. 987654321CFI
  instructor_date TEXT,                 -- 'RE 12-31-2026', 'Exp. 01-31-2027', or ''
  fail_at INTEGER,                      -- retest: the failed result this endorsement answers
  issued_at INTEGER NOT NULL,
  revoked_at INTEGER,
  revoke_note TEXT
);
CREATE INDEX endorsements_user ON endorsements(user_id);
-- The signing instructor's endorsement details. The signature image is encrypted with the SIGNATURE_KEY secret
-- (AES-GCM) and is only ever decrypted inside the Worker to draw it on an endorsement PDF.
CREATE TABLE instructor_endorse (
  user_id INTEGER PRIMARY KEY,
  cert_kind TEXT,                       -- 'cfi_re' (no expiration, recent experience date), 'cfi_exp', or 'gi' (ground instructor)
  cert_number TEXT,
  cert_date TEXT,                       -- YYYY-MM-DD: RE end date or expiration date
  enabled INTEGER NOT NULL DEFAULT 0,
  sig_iv TEXT,
  sig_ct TEXT,
  sig_updated_at INTEGER,
  updated_at INTEGER
);
