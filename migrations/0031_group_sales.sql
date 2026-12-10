-- Group sales by instructors. An instructor (or the super instructor) makes a group order: organization, coordinator,
-- and number of seats at the group price. The order has a private pay link (/#/gpay/<token>) that opens a Stripe
-- checkout for the total. When it is paid, the site creates the group (or adds seats to an existing one), assigns the
-- group's students to that instructor, and records the sale with the instructor's commission.
CREATE TABLE group_orders (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  token          TEXT NOT NULL UNIQUE,          -- private pay link
  instructor_id  INTEGER NOT NULL REFERENCES users(id),   -- who made it, gets the students and the credit
  org            TEXT NOT NULL,
  contact_name   TEXT,
  contact_email  TEXT COLLATE NOCASE,
  seats          INTEGER NOT NULL,              -- seats being bought in this order
  per_seat_cents INTEGER NOT NULL,              -- fixed when the order is made
  add_to         TEXT,                          -- group code, when the order adds seats to an existing group
  request_id     INTEGER,                       -- the public group request it answers, if any
  status         TEXT NOT NULL DEFAULT 'open',  -- open | paid | canceled
  session_id     TEXT,                          -- the paid Stripe Checkout Session
  group_code     TEXT,                          -- the group made (or added to) when paid
  created_at     INTEGER NOT NULL,
  paid_at        INTEGER
);
CREATE INDEX idx_group_orders_inst ON group_orders(instructor_id);
CREATE INDEX idx_group_orders_session ON group_orders(session_id);

-- A purchase that paid for group seats: which group and how many seats. Never claimable as a single account.
ALTER TABLE purchases ADD COLUMN group_code TEXT;
ALTER TABLE purchases ADD COLUMN seats INTEGER;

-- The instructor whose share link the visitor came through when they sent a group request.
ALTER TABLE group_requests ADD COLUMN ref_id INTEGER REFERENCES users(id);

-- The instructor credited with selling a group.
ALTER TABLE groups ADD COLUMN sold_by INTEGER REFERENCES users(id);
