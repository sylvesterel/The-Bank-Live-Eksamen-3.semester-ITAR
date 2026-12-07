-- 004 FR-008: lists and round views stay fast with years of data. setup (artist_id) is already the first column
-- of setup's unique (artist_id, name); the partial indexes from 003 cover only open changes and corrections.
CREATE INDEX ON show_change (round_id) WHERE round_id IS NOT NULL;
CREATE INDEX ON show_change (show_id);
CREATE INDEX ON correction (round_id) WHERE resolution IS NULL;
CREATE INDEX ON correction (show_id);
CREATE INDEX ON review_round (opened_at DESC, id DESC);
