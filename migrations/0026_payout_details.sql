-- How each instructor wants their commissions paid (entered by the instructor in Share kit; seen only by them and the
-- super instructor). No bank account or card numbers are stored, only a payment app handle or a mailing address.
ALTER TABLE users ADD COLUMN payout_method TEXT;   -- zelle | paypal | venmo | cashapp | check | other
ALTER TABLE users ADD COLUMN payout_to TEXT;       -- email, phone, username, or mailing address
ALTER TABLE users ADD COLUMN payout_updated_at INTEGER;
