-- How a sale's referring instructor was found: 'link' (their share link, carried through Stripe) or 'buyer' (the buyer
-- picked the instructor on the account setup page because the payment had no instructor tag).
ALTER TABLE purchases ADD COLUMN referrer_source TEXT;
UPDATE purchases SET referrer_source='link' WHERE referrer_id IS NOT NULL;
