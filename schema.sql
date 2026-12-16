-- Gym Log schema for Cloudflare D1 (SQLite).
-- Ids are made on the device; (user_id, id) is the key so seed ids can repeat across users.
-- rev is the server time of the last write and drives incremental sync.

CREATE TABLE IF NOT EXISTS exercises (
  user_id    TEXT    NOT NULL,
  id         TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  category   TEXT    NOT NULL DEFAULT 'Other',
  deleted    INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  rev        INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS sets (
  user_id     TEXT    NOT NULL,
  id          TEXT    NOT NULL,
  exercise_id TEXT    NOT NULL,
  date        TEXT    NOT NULL,          -- YYYY-MM-DD, the day of the workout
  weight      REAL    NOT NULL,
  reps        INTEGER NOT NULL,
  note        TEXT    NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL,
  deleted     INTEGER NOT NULL DEFAULT 0,
  updated_at  INTEGER NOT NULL,
  rev         INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS exercises_rev ON exercises (user_id, rev);
CREATE INDEX IF NOT EXISTS sets_rev      ON sets (user_id, rev);
CREATE INDEX IF NOT EXISTS sets_date     ON sets (user_id, date);
CREATE INDEX IF NOT EXISTS sets_exercise ON sets (user_id, exercise_id, date);
