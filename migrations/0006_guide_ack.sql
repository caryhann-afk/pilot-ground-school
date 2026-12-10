-- FAA test and IACRA guide: a student must read and acknowledge it before the certificate is shown.
ALTER TABLE users ADD COLUMN guide_ack_at INTEGER;       -- when the current guide was acknowledged
ALTER TABLE users ADD COLUMN guide_ack_version TEXT;     -- which version of the guide was acknowledged
