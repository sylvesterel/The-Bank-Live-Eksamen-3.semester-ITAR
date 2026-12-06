-- An answer the production manager registered for the freelancer, fx after a call or a swap; NULL when the
-- freelancer answered themselves (003 FR-027)
ALTER TABLE show_answer ADD COLUMN answered_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL;

INSERT INTO security_event_type (id, key) VALUES (37, 'show_answer_registered');
