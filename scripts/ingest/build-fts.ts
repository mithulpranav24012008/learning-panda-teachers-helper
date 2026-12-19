/**
 * Step 2 of ingestion: build the keyword index (SQLite FTS5) from data/processed/chunks.jsonl.
 * The tokenizer keeps combining marks inside tokens, so Devanagari words with matras stay whole.
 *
 * Usage: npm run ingest:fts
 */
import fs from "node:fs";
import readline from "node:readline";
import Database from "better-sqlite3";
import type { Chunk } from "../../src/lib/syllabus/types";
import { CHUNKS_FILE, FTS_DB, INDEX_DIR } from "./paths";
import { FTS_TOKENIZER } from "../../src/lib/search/fts-schema";

async function main() {
  if (!fs.existsSync(CHUNKS_FILE)) throw new Error("Run `npm run ingest:load` first.");
  fs.mkdirSync(INDEX_DIR, { recursive: true });
  // Remove the old index and its write-ahead files (stop running servers first: they keep the old index open).
  for (const f of [FTS_DB, `${FTS_DB}-wal`, `${FTS_DB}-shm`]) if (fs.existsSync(f)) fs.rmSync(f);

  const db = new Database(FTS_DB);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE chunks (
      rowid INTEGER PRIMARY KEY,
      id TEXT UNIQUE NOT NULL,
      book_code TEXT NOT NULL,
      class INTEGER NOT NULL,
      subject TEXT NOT NULL,
      medium TEXT NOT NULL,
      part TEXT NOT NULL,
      chapter INTEGER,
      chapter_title TEXT NOT NULL,
      section TEXT,
      page_start INTEGER,
      page_end INTEGER,
      quality TEXT NOT NULL,
      pair_book_code TEXT,
      overlap_chars INTEGER NOT NULL DEFAULT 0,
      text TEXT NOT NULL
    );
    CREATE INDEX chunks_filter ON chunks(class, subject, medium);
    CREATE INDEX chunks_chapter ON chunks(book_code, chapter);
    CREATE VIRTUAL TABLE chunks_fts USING fts5(
      text, chapter_title, section,
      content='chunks', content_rowid='rowid',
      tokenize="${FTS_TOKENIZER}"
    );
  `);

  const insert = db.prepare(`
    INSERT INTO chunks (id, book_code, class, subject, medium, part, chapter, chapter_title, section,
                        page_start, page_end, quality, pair_book_code, overlap_chars, text)
    VALUES (@id, @book_code, @class, @subject, @medium, @part, @chapter, @chapter_title, @section,
            @page_start, @page_end, @quality, @pair_book_code, @overlap_chars, @text)
  `);
  /**
   * The NCERT Hindi PDFs write some conjuncts with an invisible zero-width joiner ("संश्\u200dलेषण"). The FTS
   * tokenizer treats it as a word break, so a normally typed "संश्लेषण" (photosynthesis) never matched.
   * Drop zero-width (non-)joiners from the stored text; keep overlap_chars pointing at the same place.
   */
  const ZW = /[\u200C\u200D]/g;
  const normaliseJoiners = (r: Chunk): Chunk => {
    if (!ZW.test(r.text)) return r;
    const removedInOverlap = (r.text.slice(0, r.overlap_chars ?? 0).match(ZW) ?? []).length;
    return { ...r, text: r.text.replace(ZW, ""), overlap_chars: (r.overlap_chars ?? 0) - removedInOverlap };
  };
  const batch = db.transaction((rows: Chunk[]) => {
    for (const r of rows) insert.run(normaliseJoiners(r));
  });

  const rl = readline.createInterface({ input: fs.createReadStream(CHUNKS_FILE), crlfDelay: Infinity });
  let buf: Chunk[] = [];
  let n = 0;
  for await (const line of rl) {
    if (!line.trim()) continue;
    buf.push(JSON.parse(line));
    if (buf.length >= 2000) {
      batch(buf);
      n += buf.length;
      buf = [];
    }
  }
  batch(buf);
  n += buf.length;

  db.exec(`INSERT INTO chunks_fts(chunks_fts) VALUES('rebuild'); INSERT INTO chunks_fts(chunks_fts) VALUES('optimize');`);
  // Vocabulary of the index (word → number of chunks), used for spelling correction at query time.
  db.exec(`CREATE VIRTUAL TABLE chunks_vocab USING fts5vocab(chunks_fts, 'row');`);
  db.close();
  console.log(`Indexed ${n} chunks → ${FTS_DB}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
