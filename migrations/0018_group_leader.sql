-- Group leader link: a secret token per group. Anyone with /#/lead/<token> sees the group's course progress
-- (no sign-in). The super instructor can copy or replace it under Manage > Purchases.
ALTER TABLE groups ADD COLUMN leader_token TEXT;
CREATE UNIQUE INDEX idx_groups_leader ON groups(leader_token);
