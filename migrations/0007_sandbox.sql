-- Test mode for beta testers: each tester's private, made-up practice data for the instructor tools.
CREATE TABLE sandboxes (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  state_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
