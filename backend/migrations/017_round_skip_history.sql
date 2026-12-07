-- FR-001: a round can be skipped at any step, also after sending
ALTER TABLE review_round DROP CONSTRAINT review_round_check6;

ALTER TABLE review_round
  -- The reason given when skipping (FR-001)
  ADD COLUMN closed_note text NULL CHECK (char_length(closed_note) BETWEEN 1 AND 500),
  ADD CHECK (closed_note IS NULL OR outcome = 'skipped'),
  -- When what was left moved into an active round (FR-002); NULL on a skipped round still waiting for one
  ADD COLUMN carried_at timestamptz NULL,
  -- FR-003: the round's artists (rounds.artists rows) and open agent corrections as they were at closing
  ADD COLUMN summary jsonb NULL,
  ADD CHECK (summary IS NULL OR outcome IS NOT NULL);

-- Rounds closed before this had nothing left to carry
UPDATE review_round SET carried_at = closed_at WHERE outcome IS NOT NULL;
