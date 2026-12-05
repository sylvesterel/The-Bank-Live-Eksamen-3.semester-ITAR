-- The show's own copy of its setup's freelancers. A later artist import changes setup_member only,
-- so a show that is planned or sent to the agent never changes behind the coordinator's back. Same
-- shape and cascade as setup_member, so deleting a freelancer (GDPR) still removes every trace.
CREATE TABLE show_freelancer (
  show_id bigint NOT NULL REFERENCES show(id) ON DELETE CASCADE,
  freelancer_user_id bigint NOT NULL REFERENCES freelancer(user_id) ON DELETE CASCADE,
  relation text NOT NULL CHECK (char_length(relation) BETWEEN 1 AND 100),
  PRIMARY KEY (show_id, freelancer_user_id)
);

CREATE INDEX ON show_freelancer (freelancer_user_id);

-- Set by "Send til agenter": the list the agent got. Cleared when the list is copied again.
ALTER TABLE show
  ADD COLUMN freelancers_locked_at timestamptz NULL,
  ADD COLUMN freelancers_locked_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  ADD CHECK (freelancers_locked_by IS NULL OR freelancers_locked_at IS NOT NULL);

INSERT INTO show_freelancer (show_id, freelancer_user_id, relation)
SELECT s.id, m.freelancer_user_id, m.relation
FROM show s
JOIN setup_member m ON m.setup_id = s.setup_id;

INSERT INTO security_event_type (id, key) VALUES (22, 'show_freelancers_synced');
