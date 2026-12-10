-- Lifetime access: course access no longer expires for anyone.
UPDATE users SET access_until = NULL;
-- FAA knowledge test result, set by the student: 'passed' or 'failed' (NULL = not reported yet).
ALTER TABLE users ADD COLUMN faa_result TEXT;
ALTER TABLE users ADD COLUMN faa_result_at INTEGER;
-- FAA test report codes no longer expire; a review plan stays until the student reports a new result or clears it.
UPDATE review_codes SET expires_at = 9000000000000000 WHERE expires_at > CAST(strftime('%s','now') AS INTEGER) * 1000;
-- Existing practice classes (beta test mode): Avery Collins passed the FAA test; Casey Ramirez did not and entered report codes.
UPDATE users SET faa_result = 'passed', faa_result_at = CAST(strftime('%s','now') AS INTEGER) * 1000 - 172800000
  WHERE practice_profile = 'cohort' AND name = 'Avery Collins';
UPDATE users SET faa_result = 'failed', faa_result_at = CAST(strftime('%s','now') AS INTEGER) * 1000 - 172800000
  WHERE practice_profile = 'cohort' AND name = 'Casey Ramirez';
INSERT INTO review_codes (user_id, code, task_id, created_at, expires_at)
  SELECT u.id, c.code, c.task, CAST(strftime('%s','now') AS INTEGER) * 1000 - 172200000, 9000000000000000
  FROM users u, (SELECT 'UA.II.A.K1b' AS code, 'II.A' AS task UNION ALL SELECT 'UA.III.A.K2', 'III.A' UNION ALL SELECT 'UA.IV.A.K1', 'IV.A' UNION ALL SELECT 'UA.V.B.K4', 'V.B') c
  WHERE u.practice_profile = 'cohort' AND u.name = 'Casey Ramirez';
