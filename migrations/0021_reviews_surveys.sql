-- Student reviews after passing the FAA test (usable in advertising only with the student's consent and the
-- super instructor's approval), and the end-of-course survey.
CREATE TABLE testimonials (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL UNIQUE REFERENCES users(id),
  rating      INTEGER NOT NULL,              -- 1 to 5 stars
  body        TEXT NOT NULL,
  name_style  TEXT NOT NULL,                 -- full | first_initial | anonymous
  location    TEXT,                          -- optional, as the student typed it (e.g. "Knoxville, TN")
  consent     INTEGER NOT NULL DEFAULT 0,    -- 1 = may be shown on the site and used in advertising
  practice    INTEGER NOT NULL DEFAULT 0,    -- written by a practice student in test mode; never shown
  status      TEXT NOT NULL DEFAULT 'pending',   -- pending | approved | hidden
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  reviewed_at INTEGER
);
CREATE TABLE surveys (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id),
  overall    INTEGER,          -- 1 to 5
  prepared   INTEGER,          -- 1 to 5: how ready for the FAA test
  ease       INTEGER,          -- 1 to 5: how easy the course was to use
  nps        INTEGER,          -- 0 to 10: how likely to recommend
  hours      TEXT,             -- time spent studying (range)
  helpful    TEXT,             -- JSON array of the most helpful parts
  improve    TEXT,             -- what to improve
  extra      TEXT,             -- anything else
  practice   INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
