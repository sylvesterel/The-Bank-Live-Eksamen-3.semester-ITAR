-- A show taken out of the round at import: it is imported as always, but its changes are not reviewed
-- or sent to the agent, and its plan is not to be sent out. A mistake is undone on the show page.
ALTER TABLE show
  ADD COLUMN send_excluded_at timestamptz NULL,
  ADD COLUMN send_excluded_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  ADD CHECK (send_excluded_by IS NULL OR send_excluded_at IS NOT NULL);

INSERT INTO security_event_type (id, key) VALUES
  (27, 'show_send_excluded'),
  (28, 'show_send_included');
