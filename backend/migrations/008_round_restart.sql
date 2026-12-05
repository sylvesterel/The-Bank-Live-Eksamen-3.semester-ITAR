-- A new extract during an uploaded round starts the round over, which throws away its review
INSERT INTO security_event_type (id, key) VALUES (24, 'round_restarted');
