-- Access length chosen per code when it is generated.
ALTER TABLE invite_codes ADD COLUMN access_days INTEGER;        -- student invite: course access length
ALTER TABLE reactivation_codes ADD COLUMN access_days INTEGER;  -- days added on reactivation
ALTER TABLE beta_links ADD COLUMN access_days INTEGER;          -- tester access length
