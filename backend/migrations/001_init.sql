CREATE TABLE role (
  id smallint PRIMARY KEY,
  key text UNIQUE NOT NULL,
  name text NOT NULL
);

INSERT INTO role (id, key, name) VALUES
  (1, 'admin', 'Administrator'),
  (2, 'employee', 'Medarbejder');

CREATE TABLE app_user (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('employee', 'freelancer')),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Lets subtypes reference (id, kind), so a user can only be one kind
  UNIQUE (id, kind)
);

CREATE TABLE employee (
  user_id bigint PRIMARY KEY,
  kind text NOT NULL DEFAULT 'employee' CHECK (kind = 'employee'),
  role_id smallint NOT NULL REFERENCES role(id),
  FOREIGN KEY (user_id, kind) REFERENCES app_user(id, kind) ON DELETE CASCADE
);

CREATE TABLE freelancer (
  user_id bigint PRIMARY KEY,
  kind text NOT NULL DEFAULT 'freelancer' CHECK (kind = 'freelancer'),
  phone text NOT NULL CHECK (phone ~ '^\+?[0-9 ]{6,30}$'),
  FOREIGN KEY (user_id, kind) REFERENCES app_user(id, kind) ON DELETE CASCADE
);

CREATE TABLE login_code (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  freelancer_user_id bigint NOT NULL REFERENCES freelancer(user_id) ON DELETE CASCADE,
  code_hash bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  failed_attempts smallint NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  used_at timestamptz NULL
);

CREATE INDEX ON login_code (freelancer_user_id, created_at DESC);

CREATE TABLE session (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token_hash bytea NOT NULL UNIQUE,
  user_id bigint NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON session (user_id);

CREATE TABLE security_event_type (
  id smallint PRIMARY KEY,
  key text UNIQUE NOT NULL
);

INSERT INTO security_event_type (id, key) VALUES
  (1, 'login_succeeded'),
  (2, 'login_failed'),
  (3, 'login_code_requested'),
  (4, 'logout'),
  (5, 'user_created'),
  (6, 'user_updated'),
  (7, 'role_changed'),
  (8, 'user_deactivated'),
  (9, 'user_reactivated'),
  (10, 'freelancer_deleted');

CREATE TABLE security_event (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type_id smallint NOT NULL REFERENCES security_event_type(id),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  -- SET NULL so deleting a freelancer leaves no trail back to the person (GDPR)
  actor_user_id bigint NULL REFERENCES app_user(id) ON DELETE SET NULL,
  subject_user_id bigint NULL REFERENCES app_user(id) ON DELETE SET NULL
);
