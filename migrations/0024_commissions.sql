-- Instructor commissions. A sale made through an instructor's share link (Share kit) earns that instructor a
-- commission: a percentage of the price before tax (COMMISSION_PCT in src/config.js, 20%), or the instructor's own
-- rate in users.commission_pct. The amount is fixed when the order is recorded. It becomes owed once the refund window
-- passes; the super instructor pays it outside the site and records the payment (commission_payouts).
ALTER TABLE users ADD COLUMN commission_pct INTEGER;            -- NULL = the default rate
ALTER TABLE purchases ADD COLUMN subtotal_cents INTEGER;        -- price before tax
ALTER TABLE purchases ADD COLUMN referrer_id INTEGER REFERENCES users(id);   -- instructor whose share link brought the sale
ALTER TABLE purchases ADD COLUMN commission_cents INTEGER;
ALTER TABLE purchases ADD COLUMN commission_payout_id INTEGER;  -- the payout that paid this commission
ALTER TABLE purchases ADD COLUMN clawback_payout_id INTEGER;    -- refunded after it was paid: taken back in this payout
CREATE INDEX idx_purchases_referrer ON purchases(referrer_id);
CREATE TABLE commission_payouts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  instructor_id INTEGER NOT NULL REFERENCES users(id),
  amount_cents  INTEGER NOT NULL,
  note          TEXT,
  test_mode     INTEGER NOT NULL DEFAULT 0,
  paid_at       INTEGER NOT NULL,
  created_by    INTEGER REFERENCES users(id)
);
CREATE INDEX idx_payouts_instructor ON commission_payouts(instructor_id);
