-- Questions from visitors who have not bought the course yet ("Ask a question" on the start page).
-- Every instructor and the super instructor see them under Manage > Student Questions; the visitor reads the answer
-- at a private link (/#/answer/<token>).
CREATE TABLE visitor_questions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  email       TEXT,
  question    TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open',   -- open | answered | closed
  answer      TEXT,
  answered_by INTEGER REFERENCES users(id),
  answered_at INTEGER,
  ip_hash     TEXT,
  created_at  INTEGER NOT NULL
);
CREATE INDEX idx_vq_status ON visitor_questions(status, created_at);
