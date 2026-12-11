-- Rádio Conexão FM v1.1.1
-- Grade semanal administrável. Aplicar somente no D1 Preview.

CREATE TABLE IF NOT EXISTS programming_slots (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  host_name TEXT,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (start_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  CHECK (end_time GLOB '[0-2][0-9]:[0-5][0-9]')
);

CREATE INDEX IF NOT EXISTS idx_programming_weekday_time
ON programming_slots(active, weekday, start_time, display_order);
