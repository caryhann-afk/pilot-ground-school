-- Instructor share kit: a personal link (/i/<slug>) with QR codes and printables. Visits are counted per day;
-- a buyer who arrives through the link is credited to that instructor when no Lemon Squeezy affiliate is on the order.
ALTER TABLE users ADD COLUMN share_slug TEXT;
ALTER TABLE users ADD COLUMN ls_share_code TEXT;      -- the instructor's Lemon Squeezy affiliate share code (optional)
ALTER TABLE users ADD COLUMN referred_by INTEGER REFERENCES users(id);
CREATE UNIQUE INDEX idx_users_share_slug ON users(share_slug);
CREATE TABLE share_visits (
  user_id INTEGER NOT NULL REFERENCES users(id),
  day     TEXT NOT NULL,      -- YYYY-MM-DD (UTC)
  n       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
