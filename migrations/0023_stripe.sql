-- Course sales move from Lemon Squeezy to Stripe (Managed Payments, where Stripe is the merchant of record).
-- purchases.order_id now holds the Stripe Checkout Session id (cs_...); order_number is this site's own running
-- number (from 1001). payment_intent links refunds from Stripe back to the order.
ALTER TABLE purchases ADD COLUMN payment_intent TEXT;
CREATE INDEX idx_purchases_pi ON purchases(payment_intent);
