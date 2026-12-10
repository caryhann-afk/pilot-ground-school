-- Beta-tester links, tester tracking, and feedback.
CREATE TABLE beta_links (
  id TEXT PRIMARY KEY,               -- random token used in the /beta/<id> URL
  note TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  max_uses INTEGER NOT NULL,
  uses INTEGER NOT NULL DEFAULT 0,
  require_approval INTEGER NOT NULL DEFAULT 1,
  closed_at INTEGER,
  ended_at INTEGER
);
ALTER TABLE users ADD COLUMN beta_link_id TEXT REFERENCES beta_links(id);
ALTER TABLE users ADD COLUMN pending INTEGER NOT NULL DEFAULT 0;

CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  category TEXT NOT NULL,
  where_kind TEXT NOT NULL,          -- question | lesson | general
  where_ref TEXT,                    -- ACS code or task id
  context TEXT,                      -- question text, page, etc.
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  resolved_at INTEGER
);
CREATE INDEX idx_feedback_status ON feedback(status, created_at);
