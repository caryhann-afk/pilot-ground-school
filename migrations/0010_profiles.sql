-- Test mode profiles: each beta tester (and the super instructor in test mode) gets one practice student
-- and one practice instructor to switch between.
ALTER TABLE users ADD COLUMN practice_profile TEXT;   -- 'student' or 'instructor' on those two practice accounts
