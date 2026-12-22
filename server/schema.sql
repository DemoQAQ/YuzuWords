CREATE TABLE IF NOT EXISTS progress (
  word text NOT NULL, mode text NOT NULL, card jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1, PRIMARY KEY(word,mode)
);
CREATE TABLE IF NOT EXISTS reviews (
  id bigserial PRIMARY KEY, word text NOT NULL, mode text NOT NULL,
  grade smallint NOT NULL CHECK (grade BETWEEN 1 AND 4),
  reviewed_at timestamptz NOT NULL, first_seen boolean NOT NULL
);
CREATE INDEX IF NOT EXISTS by_time ON reviews(reviewed_at);
CREATE TABLE IF NOT EXISTS sessions (
  fingerprint text PRIMARY KEY,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '12 hours')
);
