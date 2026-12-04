CREATE TABLE artist (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE setup (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  artist_id bigint NOT NULL REFERENCES artist(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  -- SystemOne's external key; stored as in the source, never recomputed from the names
  systemone_name text NOT NULL UNIQUE CHECK (char_length(systemone_name) BETWEEN 1 AND 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (artist_id, name)
);

CREATE TABLE setup_member (
  setup_id bigint NOT NULL REFERENCES setup(id) ON DELETE CASCADE,
  freelancer_user_id bigint NOT NULL REFERENCES freelancer(user_id) ON DELETE CASCADE,
  relation text NOT NULL CHECK (char_length(relation) BETWEEN 1 AND 100),
  PRIMARY KEY (setup_id, freelancer_user_id)
);

CREATE INDEX ON setup_member (freelancer_user_id);

INSERT INTO security_event_type (id, key) VALUES (11, 'artists_imported');
