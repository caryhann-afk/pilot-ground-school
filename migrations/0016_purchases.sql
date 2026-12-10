-- Course purchases from Lemon Squeezy (recorded by the signed webhook at /api/webhooks/lemonsqueezy).
-- A buyer claims an order with the email they paid with and the order number on their receipt, which creates
-- their student account. Test-mode orders are kept apart from live ones (test_mode = 1).
CREATE TABLE purchases (
  order_id      TEXT PRIMARY KEY,          -- Lemon Squeezy order id
  order_number  INTEGER NOT NULL,          -- the number on the buyer's receipt
  email         TEXT NOT NULL COLLATE NOCASE,
  name          TEXT,
  product_name  TEXT,
  variant_id    TEXT,
  total_usd     INTEGER,                   -- cents
  affiliate_id  TEXT,                      -- Lemon Squeezy affiliate who referred the sale, if any
  instructor_id INTEGER REFERENCES users(id),
  test_mode     INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL,             -- paid | refunded | partial_refund
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  refunded_at   INTEGER,
  claimed_by    INTEGER REFERENCES users(id),
  claimed_at    INTEGER
);
CREATE INDEX idx_purchases_number ON purchases(order_number, test_mode);
CREATE INDEX idx_purchases_claimed ON purchases(claimed_by);

-- Each instructor can be linked to their Lemon Squeezy affiliate id. A sale through that affiliate's link
-- assigns the buyer to that instructor; a sale with no affiliate goes to the super instructor.
ALTER TABLE users ADD COLUMN ls_affiliate_id TEXT;
