-- With an API and a webhook SystemOne tells about its changes itself, and only the decisions are left. Automatic is
-- off by default, so the manual round is as before. Wherever a round's step has a time and no person, the system did it.

-- SystemOne's own id, so a show whose date and venue both changed is still the same show. NULL: only known from a file.
ALTER TABLE show ADD COLUMN systemone_id text NULL UNIQUE;

-- On the round itself, so a closed manual round keeps its seven steps when automatic is turned on later
ALTER TABLE review_round ADD COLUMN automatic boolean NOT NULL DEFAULT false;

ALTER TABLE app_setting
  ADD COLUMN automatic boolean NOT NULL DEFAULT false,
  ADD COLUMN round_interval_weeks smallint NOT NULL DEFAULT 2 CHECK (round_interval_weeks BETWEEN 1 AND 8),
  ADD COLUMN systemone_synced_at timestamptz NULL,
  -- What the coordinator should know about the last sync, in Danish; NULL when it went well
  ADD COLUMN systemone_problem text NULL;

INSERT INTO security_event_type (id, key) VALUES (39, 'round_opened');
