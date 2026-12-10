-- Training records kept like a part 141 school's (14 CFR 141.101): enrollment date, a chronological log of study,
-- subjects, and tests with grades, and the date the student graduated, ended training, or transferred, certified by
-- the chief instructor. Study time is counted while a lesson, quiz, exam, or flashcard screen is open and in use.
CREATE TABLE study_time (
  user_id INTEGER NOT NULL,
  day TEXT NOT NULL,          -- YYYY-MM-DD in the site time zone
  subject TEXT NOT NULL,      -- ACS task id (I.A), or 'exam', 'cards', 'intro', 'review'
  seconds INTEGER NOT NULL DEFAULT 0,
  first_at INTEGER, last_at INTEGER,
  PRIMARY KEY (user_id, day, subject)
);
ALTER TABLE users ADD COLUMN record_status TEXT;        -- NULL (enrolled, or graduated once a certificate is issued), 'terminated', 'transferred', 'graduated'
ALTER TABLE users ADD COLUMN record_status_at INTEGER;
ALTER TABLE users ADD COLUMN record_note TEXT;
ALTER TABLE users ADD COLUMN record_certified_by TEXT;  -- chief instructor's name, when the record is certified
ALTER TABLE users ADD COLUMN record_certified_at INTEGER;
