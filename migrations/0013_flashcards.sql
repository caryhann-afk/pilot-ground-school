-- Flashcard progress: which cards each person knows. card_id is "<task>-<position>", e.g. "I.B-3".
CREATE TABLE IF NOT EXISTS flashcards (
  user_id    INTEGER NOT NULL,
  card_id    TEXT NOT NULL,
  known      INTEGER NOT NULL DEFAULT 0,   -- 1 = "Got it", 0 = "Still learning"
  reviews    INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, card_id)
);
