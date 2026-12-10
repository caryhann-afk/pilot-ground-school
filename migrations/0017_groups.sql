-- Group (organization) purchases. A company or organization buys a number of seats; the super instructor creates a
-- group with one join code, and each person signs up with that code until the seats run out.
CREATE TABLE groups (
  code          TEXT PRIMARY KEY,          -- join code, like an invite code but usable once per seat
  org           TEXT NOT NULL,             -- organization name
  contact_name  TEXT,
  contact_email TEXT COLLATE NOCASE,       -- the coordinator; with the code, lets them check seats used
  seats         INTEGER NOT NULL,
  used          INTEGER NOT NULL DEFAULT 0,
  instructor_id INTEGER REFERENCES users(id),   -- instructor the group's students are assigned to
  order_number  INTEGER,                   -- Lemon Squeezy order number, if paid there
  note          TEXT,
  created_by    INTEGER REFERENCES users(id),
  created_at    INTEGER NOT NULL,
  closed_at     INTEGER
);
CREATE INDEX idx_groups_order ON groups(order_number);
ALTER TABLE users ADD COLUMN group_code TEXT;

-- Requests from the public "Group pricing" page.
CREATE TABLE group_requests (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  org        TEXT NOT NULL,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  phone      TEXT,
  seats      INTEGER NOT NULL,
  message    TEXT,
  status     TEXT NOT NULL DEFAULT 'new',   -- new | done
  ip_hash    TEXT,
  created_at INTEGER NOT NULL
);
