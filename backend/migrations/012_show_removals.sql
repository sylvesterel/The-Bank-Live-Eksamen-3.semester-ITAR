-- An asked freelancer taken off a show. Told at the next "Send mail", so nobody believes they play a show
-- they are off, and nothing goes out without the production manager's send (constitution I, analyse C1).
CREATE TABLE show_removal (
  show_id bigint NOT NULL REFERENCES show(id) ON DELETE CASCADE,
  freelancer_user_id bigint NOT NULL REFERENCES freelancer(user_id) ON DELETE CASCADE,
  removed_at timestamptz NOT NULL DEFAULT now(),
  notified_at timestamptz NULL,
  PRIMARY KEY (show_id, freelancer_user_id)
);

CREATE INDEX ON show_removal (freelancer_user_id);
