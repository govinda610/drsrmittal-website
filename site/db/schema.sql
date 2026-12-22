-- Visits feature schema (Cloudflare D1 / SQLite). Safe to re-run. Pre-launch: if you have an old
-- local database, delete it (node scripts/dev-api.mjs --fresh).

-- A stay = Dr. Mittal's trip to Ajmer, arrive to leave (both days included).
CREATE TABLE IF NOT EXISTS stays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  arrive TEXT NOT NULL,                    -- YYYY-MM-DD (IST)
  leave TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned',  -- planned | confirmed | postponed | cancelled
  original_arrive TEXT,                    -- set when postponed
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One row per Ajmer day of a stay. Requests attach to a day. cap = patients he will see that day.
CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  stay_id INTEGER REFERENCES stays(id),
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned',  -- same as the stay's status
  original_date TEXT,
  cap INTEGER NOT NULL DEFAULT 6,
  note TEXT NOT NULL DEFAULT '',
  agenda_sent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS visits_date ON visits(date);
CREATE INDEX IF NOT EXISTS visits_stay ON visits(stay_id);

-- One row per patient request, inquiry or "tell me" sign-up.
CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,               -- 6 chars, shown as K7P-4QX
  kind TEXT NOT NULL,                      -- slot | inquiry | notify
  visit_id INTEGER REFERENCES visits(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,                     -- digits only, NEVER returned by public endpoints
  email TEXT NOT NULL DEFAULT '',          -- optional, NEVER returned by public endpoints
  age INTEGER,
  reason TEXT NOT NULL DEFAULT '',
  first_visit INTEGER,
  win TEXT NOT NULL DEFAULT 'any',         -- morning | afternoon | any
  status TEXT NOT NULL DEFAULT 'requested',-- requested | confirmed | suggested | declined | withdrawn | answered
  slot_date TEXT,
  slot_time TEXT,
  doctor_note TEXT NOT NULL DEFAULT '',
  reminded_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS requests_visit ON requests(visit_id, status);
CREATE INDEX IF NOT EXISTS requests_slot ON requests(slot_date, status);

-- Everything the notifier was asked to send (the phone agent can also read this).
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_role TEXT NOT NULL,                   -- doctor | patient
  name TEXT, phone TEXT, email TEXT,
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  request_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  reset_at INTEGER NOT NULL                -- epoch seconds
);
