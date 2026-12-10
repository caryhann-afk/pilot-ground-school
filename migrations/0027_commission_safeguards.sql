-- Commission safeguards.
--   tax_ack_at: the instructor read and accepted the commission and tax notice (1099-NEC, W-9). Required before a
--     payment can be recorded for them.
--   commission_opt_out: the instructor chose not to receive commissions; their sales still credit them as instructor.
--   w9_received_at: the super instructor marked that this instructor's W-9 is on file (the form itself is kept outside the site).
--   commission_payouts.confirmed_at: the instructor confirmed they received the payment.
ALTER TABLE users ADD COLUMN tax_ack_at INTEGER;
ALTER TABLE users ADD COLUMN commission_opt_out INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN w9_received_at INTEGER;
ALTER TABLE commission_payouts ADD COLUMN confirmed_at INTEGER;
