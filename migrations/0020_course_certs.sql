-- "Beyond the test" courses with their own certificate (first: Night Operations for Remote Pilots).
CREATE TABLE course_results (
  user_id    INTEGER NOT NULL REFERENCES users(id),
  course     TEXT NOT NULL,             -- 'night'
  best_pct   INTEGER NOT NULL,
  tries      INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, course)
);
CREATE TABLE course_certs (
  cert_no         TEXT PRIMARY KEY,     -- NIGHT-XXXX-XXXX
  user_id         INTEGER NOT NULL REFERENCES users(id),
  course          TEXT NOT NULL,
  name            TEXT NOT NULL,
  instructor_name TEXT,
  score_pct       INTEGER NOT NULL,
  issued_at       INTEGER NOT NULL,
  UNIQUE (user_id, course)
);
