-- Questions students send to their instructor from a lesson, and the replies.
CREATE TABLE questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES users(id),
  task_id TEXT NOT NULL,                 -- the lesson (ACS task) it was asked from
  status TEXT NOT NULL DEFAULT 'open',   -- open = waiting for the instructor, answered, closed
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  student_seen_at INTEGER                -- last time the student looked at the replies
);
CREATE INDEX idx_questions_student ON questions(student_id);
CREATE INDEX idx_questions_status ON questions(status, updated_at);
CREATE TABLE question_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id INTEGER NOT NULL REFERENCES questions(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_qmsg_question ON question_messages(question_id);
