-- Step 7 "Send til produktion" closes the round now, so step 6 gets columns of its own (003 FR-021).
-- A round closed as done before this had its step 6 approved by the closing.
ALTER TABLE review_round
  ADD COLUMN agent_corrections_done_at timestamptz NULL,
  ADD COLUMN agent_corrections_done_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL;

UPDATE review_round SET agent_corrections_done_at = closed_at, agent_corrections_done_by = closed_by WHERE outcome = 'done';

ALTER TABLE review_round
  DROP CONSTRAINT review_round_outcome_check,
  ADD CHECK (outcome IN ('done', 'up_to_date', 'skipped', 'unresolved')),
  ADD CHECK (agent_corrections_done_at IS NULL OR checkups_done_at IS NOT NULL),
  ADD CHECK (outcome <> 'done' OR agent_corrections_done_at IS NOT NULL),
  -- A sent round still open when the next week's round opens; what is left goes on in that round (FR-023)
  ADD CHECK (outcome <> 'unresolved' OR sent_at IS NOT NULL);

-- Sent to production per artist; sending on (released_at) no longer hands over by itself
ALTER TABLE round_artist
  ADD COLUMN production_at timestamptz NULL,
  ADD COLUMN production_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL;

-- Before step 7, sending on was the hand-over to production
UPDATE round_artist SET production_at = released_at, production_by = released_by;

INSERT INTO security_event_type (id, key) VALUES
  (34, 'round_artist_to_production'),
  (35, 'round_unresolved'),
  (36, 'show_freelancer_replaced');
