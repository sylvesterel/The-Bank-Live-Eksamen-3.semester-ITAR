-- The database's last defence for field keys; backend/src/shows/fields.js holds the rest of each field
CREATE TABLE show_field (
  key text PRIMARY KEY
);

INSERT INTO show_field (key) VALUES
  ('setup'),
  ('venue'),
  ('city'),
  ('start_date'),
  ('end_date'),
  ('time_text'),
  ('set_length'),
  ('setup_text'),
  ('notes'),
  ('stage'),
  ('systemone_status'),
  ('fee'),
  ('breakeven'),
  ('currency'),
  ('visibility');

CREATE TABLE show (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  setup_id bigint NOT NULL REFERENCES setup(id) ON DELETE RESTRICT,
  venue text NULL CHECK (char_length(venue) <= 300),
  city text NULL CHECK (char_length(city) <= 200),
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date),
  time_text text NULL CHECK (char_length(time_text) <= 200),
  set_length text NULL CHECK (char_length(set_length) <= 200),
  setup_text text NULL CHECK (char_length(setup_text) <= 200),
  notes text NULL CHECK (char_length(notes) <= 2000),
  stage text NULL CHECK (char_length(stage) <= 2000),
  systemone_status text NULL CHECK (char_length(systemone_status) <= 100),
  fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  breakeven numeric(12,2) NULL CHECK (breakeven >= 0),
  currency text NULL CHECK (char_length(currency) <= 10),
  -- SystemOne's code as is; Back Office never publishes anything itself
  visibility text NULL CHECK (char_length(visibility) <= 50),
  -- SystemOne's state, which approved changes (history only) cannot tell
  presence text NOT NULL DEFAULT 'present' CHECK (presence IN ('present', 'missing', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON show (setup_id, start_date);
CREATE INDEX ON show (start_date);

-- Counts per import are read from show_change, so none are stored here
CREATE TABLE show_import (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  imported_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  imported_at timestamptz NOT NULL DEFAULT now()
);

-- Values are display text: old_value is the last approved value, which no longer exists once
-- the show is updated
CREATE TABLE show_change (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  show_id bigint NOT NULL REFERENCES show(id) ON DELETE CASCADE,
  import_id bigint NOT NULL REFERENCES show_import(id),
  kind text NOT NULL CHECK (kind IN ('new', 'changed', 'missing', 'returned')),
  field_key text NULL REFERENCES show_field(key),
  old_value text NULL,
  new_value text NULL,
  coordinator_approved_at timestamptz NULL,
  coordinator_approved_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  sent_to_agent_at timestamptz NULL,
  agent_approved_at timestamptz NULL,
  agent_approved_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  CHECK ((kind = 'changed') = (field_key IS NOT NULL)),
  CHECK (sent_to_agent_at IS NULL OR coordinator_approved_at IS NOT NULL),
  CHECK (agent_approved_at IS NULL OR sent_to_agent_at IS NOT NULL)
);

-- FR-014: a new import updates the pending change instead of adding another
CREATE UNIQUE INDEX ON show_change (show_id, kind, field_key) NULLS NOT DISTINCT
  WHERE agent_approved_at IS NULL;

CREATE TABLE correction (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  show_id bigint NOT NULL REFERENCES show(id) ON DELETE CASCADE,
  field_key text NOT NULL REFERENCES show_field(key),
  -- Kept when an open correction is replaced, so a rejected agent correction can restore it
  systemone_value text NULL,
  corrected_value text NOT NULL,
  created_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  applied_at timestamptz NULL,
  resolution text NULL CHECK (resolution IN ('done', 'import', 'rejected')),
  resolved_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  resolved_at timestamptz NULL,
  reject_reason text NULL CHECK (char_length(reject_reason) BETWEEN 1 AND 500),
  CHECK ((resolution IS NULL) = (resolved_at IS NULL)),
  CHECK ((resolution = 'rejected') = (reject_reason IS NOT NULL))
);

-- FR-019: a new correction of the same field updates the open one
CREATE UNIQUE INDEX ON correction (show_id, field_key) WHERE resolution IS NULL;

ALTER TABLE artist ADD COLUMN agent_user_id bigint NULL REFERENCES employee(user_id) ON DELETE SET NULL;

CREATE TABLE app_setting (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  responsible_coordinator_user_id bigint NULL REFERENCES employee(user_id) ON DELETE SET NULL
);

INSERT INTO app_setting DEFAULT VALUES;

-- Stored because "skipped" cannot be derived from anything else
CREATE TABLE monday_task (
  week_start date PRIMARY KEY,
  outcome text NULL CHECK (outcome IN ('sent', 'skipped', 'up_to_date')),
  closed_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  closed_at timestamptz NULL,
  CHECK ((outcome IS NULL) = (closed_at IS NULL))
);

CREATE UNIQUE INDEX ON monday_task ((true)) WHERE outcome IS NULL;

INSERT INTO security_event_type (id, key) VALUES
  (12, 'shows_imported'),
  (13, 'show_changes_approved'),
  (14, 'correction_created'),
  (15, 'correction_resolved'),
  (16, 'agents_notified'),
  (17, 'artist_agent_changed'),
  (18, 'settings_changed');
