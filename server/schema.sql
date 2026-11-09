CREATE TABLE IF NOT EXISTS users (
  name text PRIMARY KEY,
  pass_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_name text NOT NULL REFERENCES users(name) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS state (
  user_name text NOT NULL REFERENCES users(name) ON DELETE CASCADE,
  course text NOT NULL,
  week text NOT NULL,
  data jsonb NOT NULL,
  updated_at text NOT NULL,
  PRIMARY KEY (user_name, course, week)
);

CREATE TABLE IF NOT EXISTS invites (
  token_hash text PRIMARY KEY,
  user_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
