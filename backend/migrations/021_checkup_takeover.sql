-- A coordinator can take over an agent's check-up, e.g. for an agent who answers on paper (005 FR-006). It stands on
-- the changes sent, so it ends with them, and the next send goes to the agent again (005 FR-008).
ALTER TABLE show_change ADD COLUMN checkup_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL;

INSERT INTO security_event_type (id, key) VALUES
  (38, 'checkup_taken_over');
