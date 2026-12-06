-- A show the coordinator knows of that SystemOne's extract lacks. Only a request: the show itself comes
-- in through the import (constitution I), which closes the report when a new show has its artist and date.
CREATE TABLE missing_show (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  artist_id bigint NOT NULL REFERENCES artist(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  venue text NULL CHECK (char_length(venue) <= 300),
  city text NULL CHECK (char_length(city) <= 200),
  note text NULL CHECK (char_length(note) <= 500),
  created_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolution text NULL CHECK (resolution IN ('import', 'cancelled')),
  resolved_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  resolved_at timestamptz NULL,
  CHECK ((resolution IS NULL) = (resolved_at IS NULL))
);

INSERT INTO security_event_type (id, key) VALUES
  (25, 'missing_show_reported'),
  (26, 'missing_show_closed');
