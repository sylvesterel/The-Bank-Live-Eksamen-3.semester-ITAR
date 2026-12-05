-- Step 5 per artist: the coordinator sends a checked artist on without waiting for the other
-- agents, so one agent who does not answer never holds the rest. Only the release is stored;
-- "checked" is still derived from show_change (data-model.md).
CREATE TABLE round_artist (
  round_id bigint NOT NULL REFERENCES review_round(id),
  artist_id bigint NOT NULL REFERENCES artist(id) ON DELETE CASCADE,
  released_at timestamptz NOT NULL DEFAULT now(),
  -- NULL once the employee is deleted; the release itself is history and stays
  released_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  PRIMARY KEY (round_id, artist_id)
);

INSERT INTO security_event_type (id, key) VALUES
  (21, 'round_artist_released');
