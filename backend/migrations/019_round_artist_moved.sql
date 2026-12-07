-- An artist sent on in an unresolved or skipped round and moved into a later one (004 FR-002). The round it came from
-- tells when it was sent on, so the later round's history does not repeat it as its own (review L3).
ALTER TABLE round_artist ADD COLUMN moved_from bigint NULL REFERENCES review_round(id);
