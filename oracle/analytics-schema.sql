CREATE TABLE IF NOT EXISTS section_daily(day TEXT NOT NULL, section TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,section));
CREATE TABLE IF NOT EXISTS assistant_daily(day TEXT NOT NULL, status TEXT NOT NULL, topic TEXT NOT NULL, requests INTEGER NOT NULL DEFAULT 0, duration_ms INTEGER NOT NULL DEFAULT 0, neurons REAL NOT NULL DEFAULT 0, measured INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,status,topic));
CREATE TABLE IF NOT EXISTS question_review(id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, topic TEXT NOT NULL, question TEXT NOT NULL, answer TEXT NOT NULL, response_ms INTEGER NOT NULL, neurons REAL, inference TEXT);
CREATE INDEX IF NOT EXISTS review_created ON question_review(created_at DESC);

CREATE TABLE IF NOT EXISTS visitor_activity(day TEXT NOT NULL, visitor_id TEXT NOT NULL, session_id TEXT NOT NULL, section TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,visitor_id,session_id,section)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS visitor_activity_visitor_day ON visitor_activity(visitor_id,day);

