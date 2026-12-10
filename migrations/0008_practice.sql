-- Test mode: the super instructor can switch it on; practice students belong to whoever made them.
ALTER TABLE users ADD COLUMN test_mode INTEGER NOT NULL DEFAULT 0;   -- super instructor is using test mode
ALTER TABLE users ADD COLUMN practice_owner INTEGER;                 -- set on practice (fake) students: the account that made them
ALTER TABLE sessions ADD COLUMN return_to INTEGER;                    -- session opened "as a practice student": who to switch back to
