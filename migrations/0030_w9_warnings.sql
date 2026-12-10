-- Owner warnings as an instructor's commissions for the year approach and reach the W-9 / 1099-NEC threshold.
-- Remembered per year so each email is sent once: level 1 = approaching (75%), 2 = reached.
ALTER TABLE users ADD COLUMN w9_warn_year INTEGER;
ALTER TABLE users ADD COLUMN w9_warn_level INTEGER NOT NULL DEFAULT 0;
