-- Location number of the page a report was sent from (for example P02-I.A = lesson I.A), so fixes can be found fast.
ALTER TABLE feedback ADD COLUMN location TEXT;
