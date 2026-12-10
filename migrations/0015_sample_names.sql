-- Sample data never uses a real person's name. Practice profiles (test mode) get made-up names,
-- and sample/test certificates show a made-up instructor.
UPDATE users SET name = 'Sam Carter' WHERE practice_profile = 'student';
UPDATE users SET name = 'Dana Whitfield' WHERE practice_profile = 'instructor';
UPDATE certificates SET name = 'Sam Carter' WHERE user_id IN (SELECT id FROM users WHERE practice_profile = 'student');
UPDATE certificates SET instructor_name = 'Dana Whitfield' WHERE cert_no LIKE 'SAMPLE-%' OR cert_no LIKE 'TEST-%';
