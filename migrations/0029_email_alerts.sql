-- Email alerts. On Cloudflare's free plan the site can email only addresses verified in Email Routing, so each
-- staff member turns alerts on and verifies their address once (Cloudflare sends the verification email).
ALTER TABLE users ADD COLUMN email_alerts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN email_verified_at INTEGER;   -- when Cloudflare reported the address verified
ALTER TABLE users ADD COLUMN email_verify_sent_at INTEGER;
