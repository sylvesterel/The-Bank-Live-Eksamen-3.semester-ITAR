-- The week's round replaces the Monday task; there is no production data yet (data-model.md)
DROP TABLE monday_task;

-- One column pair per step (who and when), since the steps are fixed (BPMN) and the database can
-- then enforce their order itself
CREATE TABLE review_round (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  week_start date NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  -- NULL: opened by the Monday timer
  opened_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  upload_done_at timestamptz NULL,
  upload_done_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  review_done_at timestamptz NULL,
  review_done_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  corrections_done_at timestamptz NULL,
  corrections_done_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  sent_at timestamptz NULL,
  sent_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  checkups_done_at timestamptz NULL,
  checkups_done_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  -- Step 6 or another way of closing; outcome tells which
  closed_at timestamptz NULL,
  closed_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  outcome text NULL CHECK (outcome IN ('done', 'up_to_date', 'skipped')),
  CHECK (review_done_at IS NULL OR upload_done_at IS NOT NULL),
  CHECK (corrections_done_at IS NULL OR review_done_at IS NOT NULL),
  CHECK (sent_at IS NULL OR corrections_done_at IS NOT NULL),
  CHECK (checkups_done_at IS NULL OR sent_at IS NOT NULL),
  CHECK ((outcome IS NULL) = (closed_at IS NULL)),
  CHECK (outcome <> 'done' OR checkups_done_at IS NOT NULL),
  CHECK (outcome <> 'skipped' OR sent_at IS NULL),
  -- Analyse C1: a reviewed round has work in it, so an import without changes cannot close it
  CHECK (outcome <> 'up_to_date' OR review_done_at IS NULL)
);

-- At most one active round (before sending). Rounds on step 5-6 run beside the next week's, so one
-- agent who does not answer never blocks the others (analyse H1).
CREATE UNIQUE INDEX ON review_round ((true)) WHERE outcome IS NULL AND sent_at IS NULL;

-- The round the change was sent in; reset with sent_to_agent_at when an import moves it (analyse C2)
ALTER TABLE show_change ADD COLUMN round_id bigint NULL REFERENCES review_round(id);
ALTER TABLE show_change ADD CHECK (round_id IS NULL OR sent_to_agent_at IS NOT NULL);

-- Agent corrections only: the round of the show's sent changes (analyse C3)
ALTER TABLE correction ADD COLUMN round_id bigint NULL REFERENCES review_round(id);
-- When the correction was in a mail to the coordinator, so none is mailed twice (FR-026, analyse M2)
ALTER TABLE correction ADD COLUMN notified_at timestamptz NULL;

INSERT INTO security_event_type (id, key) VALUES
  (19, 'round_step_approved'),
  (20, 'round_skipped');
