-- The artist's production manager, an employee like the agent (FR-001)
ALTER TABLE artist ADD COLUMN production_user_id bigint NULL REFERENCES employee(user_id) ON DELETE SET NULL;

-- Sent on to production when the coordinator releases the artist in the round; a new release clears the
-- approval, since the show may have changed (FR-002)
ALTER TABLE show
  ADD COLUMN production_at timestamptz NULL,
  ADD COLUMN staffing_approved_at timestamptz NULL,
  ADD COLUMN staffing_approved_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  ADD CHECK (staffing_approved_at IS NULL OR production_at IS NOT NULL),
  ADD CHECK (staffing_approved_by IS NULL OR staffing_approved_at IS NOT NULL);

CREATE INDEX ON show (production_at) WHERE production_at IS NOT NULL;

-- When the freelancer was last asked in a mail; only then is the show theirs to see (constitution I)
ALTER TABLE show_freelancer ADD COLUMN requested_at timestamptz NULL;

-- Apart from show_freelancer, so a decline stays when the production manager replaces the person (FR-014).
-- Cascades with the freelancer like every other trace of them (GDPR).
CREATE TABLE show_answer (
  show_id bigint NOT NULL REFERENCES show(id) ON DELETE CASCADE,
  freelancer_user_id bigint NOT NULL REFERENCES freelancer(user_id) ON DELETE CASCADE,
  answer text NOT NULL CHECK (answer IN ('accepted', 'declined')),
  reason text NULL CHECK (char_length(reason) BETWEEN 1 AND 500),
  answered_at timestamptz NOT NULL DEFAULT now(),
  seen_at timestamptz NULL,
  seen_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  PRIMARY KEY (show_id, freelancer_user_id),
  CHECK ((answer = 'declined') = (reason IS NOT NULL)),
  CHECK (seen_at IS NULL OR answer = 'declined'),
  CHECK (seen_by IS NULL OR seen_at IS NOT NULL)
);

CREATE INDEX ON show_answer (freelancer_user_id);

INSERT INTO security_event_type (id, key) VALUES
  (29, 'artist_production_changed'),
  (30, 'staffing_approved'),
  (31, 'freelancers_requested'),
  (32, 'show_answered'),
  (33, 'declines_seen');
