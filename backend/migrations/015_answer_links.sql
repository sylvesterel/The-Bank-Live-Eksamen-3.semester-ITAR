-- The link in a staffing mail: it answers the mail's shows without a login (003 FR-028). Only the hash is
-- stored, as for sessions. It ends when the answer is registered, or at expires_at at the latest, and it only
-- reaches its own freelancer's shows from that mail (constitution III).
CREATE TABLE answer_link (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token_hash bytea NOT NULL UNIQUE,
  freelancer_user_id bigint NOT NULL REFERENCES freelancer(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz NULL,
  CHECK (expires_at > created_at)
);

CREATE INDEX ON answer_link (freelancer_user_id);

CREATE TABLE answer_link_show (
  link_id bigint NOT NULL REFERENCES answer_link(id) ON DELETE CASCADE,
  show_id bigint NOT NULL REFERENCES show(id) ON DELETE CASCADE,
  PRIMARY KEY (link_id, show_id)
);
