import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

/**
 * App data (teachers, saved kits and notes) in data/app.db, separate from the read-only search index.
 * Only a display name is stored for each teacher; no student data is ever stored.
 */
let db: Database.Database | null = null;

export function dataDir(): string {
  return process.env.APP_DATA_DIR ?? path.join(process.cwd(), "data");
}

export function appDb(): Database.Database {
  if (db) return db;
  fs.mkdirSync(dataDir(), { recursive: true });
  db = new Database(path.join(dataDir(), "app.db"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS kits (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      query TEXT NOT NULL,
      language TEXT NOT NULL,
      topic TEXT NOT NULL,
      class INTEGER,
      subject TEXT,
      chapter_title TEXT,
      response TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS kits_teacher ON kits(teacher_id, created_at DESC);
  `);
  // Demo identities are bound to a browser (a random device id), not just a typed name.
  const cols = db.prepare("PRAGMA table_info(teachers)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "device")) db.exec("ALTER TABLE teachers ADD COLUMN device TEXT");
  db.exec("CREATE INDEX IF NOT EXISTS teachers_device ON teachers(device, name)");
  // A teacher's checklist rating of a kit (src/lib/pedagogy/rubric.ts).
  const kitCols = db.prepare("PRAGMA table_info(kits)").all() as { name: string }[];
  if (!kitCols.some((c) => c.name === "rating")) db.exec("ALTER TABLE kits ADD COLUMN rating TEXT");
  // LearningPanda integration: teachers who sign in through LearningPanda, and one-time token ids.
  const teacherCols = db.prepare("PRAGMA table_info(teachers)").all() as { name: string }[];
  if (!teacherCols.some((c) => c.name === "external_id")) db.exec("ALTER TABLE teachers ADD COLUMN external_id TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS teachers_external ON teachers(external_id) WHERE external_id IS NOT NULL");
  db.exec("CREATE TABLE IF NOT EXISTS lp_token_jti (jti TEXT PRIMARY KEY, exp INTEGER NOT NULL)");
  // What each teacher teaches (asked once after the first sign-in; see src/lib/profile.ts).
  if (!teacherCols.some((c) => c.name === "profile")) db.exec("ALTER TABLE teachers ADD COLUMN profile TEXT");
  // A teacher's own notes: typed, dictated (speech turned into text in the browser) or voice (audio kept).
  db.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      kind TEXT NOT NULL CHECK (kind IN ('typed', 'dictated', 'voice')),
      title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      audio BLOB,
      audio_type TEXT,
      duration_s INTEGER
    );
    CREATE INDEX IF NOT EXISTS notes_teacher ON notes(teacher_id, updated_at DESC);
  `);
  return db;
}
