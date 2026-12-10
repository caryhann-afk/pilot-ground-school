-- Part 107 Ground School schema
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  pw_hash TEXT NOT NULL,
  pw_salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super','instructor','student')),
  instructor_id INTEGER REFERENCES users(id),
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  last_seen INTEGER
);
CREATE INDEX idx_users_instructor ON users(instructor_id);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE invite_codes (
  code TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('instructor','student')),
  created_by INTEGER NOT NULL REFERENCES users(id),
  note TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_by INTEGER REFERENCES users(id),
  used_at INTEGER,
  revoked INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_invites_creator ON invite_codes(created_by);

CREATE TABLE reset_codes (
  code TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_by INTEGER NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE TABLE login_failures (
  email TEXT NOT NULL COLLATE NOCASE,
  at INTEGER NOT NULL
);
CREATE INDEX idx_login_failures ON login_failures(email, at);

CREATE TABLE lesson_reads (
  user_id INTEGER NOT NULL REFERENCES users(id),
  task_id TEXT NOT NULL,
  read_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, task_id)
);

-- kind: 'quiz' or 'exam'. key_json holds the answer key (never sent to the browser).
CREATE TABLE attempts (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('quiz','exam')),
  scope TEXT NOT NULL,          -- task | area | missed | full | short
  scope_id TEXT,                -- task id or area id
  key_json TEXT NOT NULL,       -- [{qid, correctIndex}]
  picks_json TEXT,              -- [index|null]
  total INTEGER NOT NULL,
  correct INTEGER,
  pct INTEGER,
  missed_json TEXT,             -- ["UA.I.B.K21a", ...]
  started_at INTEGER NOT NULL,
  deadline INTEGER,
  finished_at INTEGER
);
CREATE INDEX idx_attempts_user ON attempts(user_id, kind, finished_at);

CREATE TABLE certificates (
  cert_no TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
  name TEXT NOT NULL,
  instructor_name TEXT,
  exam_pct INTEGER NOT NULL,
  issued_at INTEGER NOT NULL
);
