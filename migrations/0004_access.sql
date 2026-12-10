-- Student access periods, reactivation codes, and FAA test report (AKTR) review unlocks.
ALTER TABLE users ADD COLUMN access_until INTEGER;   -- NULL = no expiry (staff)
-- Existing students get 90 days from when they registered (matches the default ACCESS_DAYS).
UPDATE users SET access_until = created_at + 90 * 86400000 WHERE role = 'student';

CREATE TABLE reactivation_codes (
  code TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),   -- the one student this code is for
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  revoked INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_react_user ON reactivation_codes(user_id);

-- ACS codes a student entered from a failed FAA knowledge test report.
CREATE TABLE review_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  code TEXT NOT NULL,
  task_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_review_user ON review_codes(user_id, expires_at);
