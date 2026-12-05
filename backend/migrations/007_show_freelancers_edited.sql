-- A show whose freelancers someone added or removed by hand. The artist's mass update leaves it alone,
-- so a deliberate change is never overwritten by a new setup list. Only the show's own update or a
-- change of setup copies the setup again, and that clears the mark.
ALTER TABLE show
  ADD COLUMN freelancers_edited_at timestamptz NULL,
  ADD COLUMN freelancers_edited_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  ADD CHECK (freelancers_edited_by IS NULL OR freelancers_edited_at IS NOT NULL);

CREATE INDEX ON show (freelancers_edited_at) WHERE freelancers_edited_at IS NOT NULL;

INSERT INTO security_event_type (id, key) VALUES (23, 'show_freelancers_edited');
