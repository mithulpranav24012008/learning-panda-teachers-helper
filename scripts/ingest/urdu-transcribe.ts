/**
 * Re-read the Urdu NCERT books with Gemini.
 *
 * Status (21 Dec 2026): not usable for the whole library. Gemini's recitation filter refuses most textbook
 * pages (finishReason RECITATION), and the Flash models allow ~20 requests a day on the free tier.
 * Do not try to get around the filter; use a licensed or local Urdu OCR instead if one becomes available.
 * The data repo's Urdu text came from Tesseract, which reads
 * Nastaliq badly (broken words, wrong letters, mangled maths). Gemini reads the PDF pages and gives clean
 * Urdu. Each chapter PDF is split into pieces of up to 10 pages / ~12 MB (split_pdf.py): whole chapters can
 * be over 100 MB, and long answers come back cut short or empty. Pieces over 10 MB go through the Files API.
 * Output: data/urdu-text/<book>/<part>.json with the chapter title and one entry per page. Resumable:
 * parts already done are skipped, so run it again after a quota stop.
 *
 * Model: URDU_OCR_MODELS, default the app's fallback model (gemini-3.5-flash-lite), so the main kit model
 * keeps its daily quota. The Flash models read Urdu too, but their free tier allows only ~20 requests a day.
 *
 * Each result is checked against the Tesseract text by character 3-gram overlap: a transcription that
 * shares almost nothing with the scan is likely invented, and is flagged in the report.
 *
 * Usage: npm run ingest:urdu [-- --book=june1] [--concurrency=3]
 */
import fs from "node:fs";
import path from "node:path";
import { glob } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import os from "node:os";
import { gemini, errorStatus, quotaName } from "../../src/lib/gemini/client";
import { DATA_DIR, DATA_REPO } from "./paths";

const OUT_DIR = path.join(DATA_DIR, "urdu-text");
const MODELS = (process.env.URDU_OCR_MODELS ?? "gemini-3.5-flash-lite").split(",").map((s) => s.trim());
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];

export interface UrduPart {
  book_code: string;
  part: string; // e.g. ch02, zz-answers
  title: string;
  pages: { page: number; text: string }[];
  model: string;
  overlap: number; // 3-gram overlap with the Tesseract text, 0–1
  source_url: string;
}

const PROMPT = `This PDF is one chapter (or appendix) of an NCERT Urdu textbook. Transcribe it exactly.
- First line: "# " followed by the title of the lesson as printed in Urdu: the name of the story, poem, essay or chapter. Many lessons open with a short biography of the author; the author's name is NOT the title. For a chapter in a subject book (science, maths, history…), use the chapter heading. If there is no title, write "# -".
- Then, before each page, a line "<!-- page N -->" (N = page number within this PDF, starting at 1).
- This PDF may be only part of the chapter; transcribe every page in it.
- Keep headings, numbering, questions, exercises and paragraphs. Write numbers, formulas and English words as printed.
- Do not translate, summarise, correct or add anything. Skip running headers and footers.
Output plain text only.`;

function trigrams(s: string): Set<string> {
  const t = s.replace(/[^\p{L}\p{N}]+/gu, "");
  const out = new Set<string>();
  for (let i = 0; i + 3 <= t.length; i++) out.add(t.slice(i, i + 3));
  return out;
}

/** Share of the scan's trigrams that the transcription also has (the scan is noisy, so ~0.2+ is normal). */
function overlap(gem: string, tess: string): number {
  const a = trigrams(gem);
  const b = trigrams(tess);
  if (!b.size) return 0;
  let hit = 0;
  for (const g of b) if (a.has(g)) hit++;
  return hit / b.size;
}

function parse(text: string): { title: string; pages: { page: number; text: string }[] } {
  const lines = text.replace(/^```\w*\n?|```\s*$/g, "").split("\n");
  const titleLine = lines.find((l) => l.startsWith("# "));
  const title = titleLine ? titleLine.slice(2).trim().replace(/^-$/, "") : "";
  const pages: { page: number; text: string }[] = [];
  let cur: { page: number; lines: string[] } | null = null;
  for (const l of lines) {
    const m = l.match(/^<!--\s*page\s+(\d+)\s*-->/i);
    if (m) {
      if (cur) pages.push({ page: cur.page, text: cur.lines.join("\n").trim() });
      cur = { page: Number(m[1]), lines: [] };
    } else if (cur) cur.lines.push(l);
  }
  if (cur) pages.push({ page: cur.page, text: cur.lines.join("\n").trim() });
  return { title, pages: pages.filter((p) => p.text) };
}

const exhausted = new Set<string>();

type Piece = { file: string; first_page: number; pages: number };

function split(pdf: string): Piece[] {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "urdu-split-"));
  const out = execFileSync("python3", ["-I", path.join(__dirname, "split_pdf.py"), pdf, dir, "10", "12000000"], { encoding: "utf8", maxBuffer: 1 << 24 });
  return JSON.parse(out) as Piece[];
}

/** The scan's text for a page range (to check a piece against). */
function scanText(rows: { text: string; page_start: number | null; page_end: number | null }[], first: number, last: number): string {
  return rows.filter((r) => (r.page_end ?? r.page_start ?? 0) >= first && (r.page_start ?? 0) <= last).map((r) => r.text).join(" ");
}

async function pdfPart(file: string): Promise<{ inlineData?: { mimeType: string; data: string }; fileData?: { mimeType: string; fileUri: string } }> {
  if (fs.statSync(file).size <= 10_000_000) return { inlineData: { mimeType: "application/pdf", data: fs.readFileSync(file).toString("base64") } };
  const up = await gemini().files.upload({ file, config: { mimeType: "application/pdf" } });
  return { fileData: { mimeType: "application/pdf", fileUri: up.uri! } };
}

/** Transcribe one piece; pages come back numbered within the piece. */
async function transcribe(piece: Piece, scan: string, start = 0): Promise<{ text: string; model: string }> {
  // Each worker starts on a different model, so parallel workers spread over the models' limits.
  for (const model of [...MODELS.slice(start % MODELS.length), ...MODELS.slice(0, start % MODELS.length)]) {
    if (exhausted.has(model)) continue;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        const r = await gemini().models.generateContent({
          model,
          contents: [{ role: "user", parts: [await pdfPart(piece.file), { text: PROMPT }] }],
          config: { temperature: 0, maxOutputTokens: 60000 },
        });
        const text = r.text ?? "";
        if (!text.includes("<!-- page")) throw new Error(`no page markers (${text.length} chars, finish ${r.candidates?.[0]?.finishReason ?? "?"})`);
        // Flash-Lite sometimes returns only headings and page numbers: reject that when the scan shows real text.
        const { pages } = parse(text);
        const chars = pages.reduce((n, p) => n + p.text.length, 0);
        const scanChars = scan.replace(/\s+/g, "").length;
        const ov = overlap(text, scan);
        if (scanChars > 400 * piece.pages && (chars < 0.3 * scanChars || ov < 0.12)) {
          throw new Error(`too little text (${chars} chars vs ${scanChars} in the scan, overlap ${ov.toFixed(2)})`);
        }
        return { text, model };
      } catch (err) {
        const status = errorStatus(err);
        if (status === 404 && /model/i.test((err as Error).message)) {
          console.warn(`  ${model}: not available to this key`);
          exhausted.add(model);
          break;
        }
        if (status === 429 && /PerDay/i.test(quotaName(err) ?? "")) {
          console.warn(`  ${model}: daily quota used up`);
          exhausted.add(model);
          break;
        }
        console.warn(`  ${model} attempt ${attempt}: ${status ?? ""} ${(err as Error).message.slice(0, 200)}`);
        if (attempt === 4) throw err;
        await new Promise((r) => setTimeout(r, (status === 429 ? 30 : 8) * 1000 * attempt));
      }
    }
  }
  throw new Error("QUOTA");
}

async function main() {
  const only = arg("book");
  const concurrency = Number(arg("concurrency") ?? 3);
  const jobs: { code: string; subject: string; part: string; pdf: string; tess: string; rows: { text: string; page_start: number | null; page_end: number | null }[]; url: string; out: string }[] = [];
  for await (const f of glob("cbse/class-*/*/*/book.json", { cwd: DATA_REPO })) {
    const meta = JSON.parse(fs.readFileSync(path.join(DATA_REPO, f), "utf8")) as { book_code: string; medium: string; subject: string };
    if (meta.medium !== "urdu" || (only && meta.book_code !== only)) continue;
    const dir = path.dirname(path.join(DATA_REPO, f));
    for (const part of fs.readdirSync(dir).sort()) {
      const chunksFile = path.join(dir, part, "chunks.jsonl");
      if (part === "00-prelims" || !fs.existsSync(chunksFile)) continue;
      const rows = fs.readFileSync(chunksFile, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { source_url: string; text: string; page_start: number | null; page_end: number | null });
      if (!rows.length) continue;
      const name = path.basename(new URL(rows[0].source_url).pathname);
      const pdf = path.join(DATA_REPO, "raw", meta.book_code, name);
      if (!fs.existsSync(pdf)) {
        console.warn(`  missing PDF ${meta.book_code}/${name}`);
        continue;
      }
      jobs.push({ code: meta.book_code, subject: meta.subject, part, pdf, tess: rows.map((r) => r.text).join(" "), rows, url: rows[0].source_url, out: path.join(OUT_DIR, meta.book_code, `${part}.json`) });
    }
  }
  // The Urdu language books first: the Urdu-medium subject books translate English books already indexed.
  const todo = jobs.filter((j) => !fs.existsSync(j.out)).sort((a, b) => Number(b.subject === "Urdu") - Number(a.subject === "Urdu") || a.out.localeCompare(b.out));
  console.log(`Urdu parts: ${jobs.length}, already done: ${jobs.length - todo.length}, to do: ${todo.length} (models: ${MODELS.join(", ")})`);

  let done = 0;
  let stopped = false;
  const worker = async (w: number) => {
    while (!stopped) {
      const j = todo.shift();
      if (!j) return;
      try {
        const t0 = Date.now();
        const pieces = split(j.pdf);
        let title = "";
        const pages: { page: number; text: string }[] = [];
        const texts: string[] = [];
        const used = new Set<string>();
        for (const pc of pieces) {
          const last = pc.first_page + pc.pages - 1;
          const { text, model } = await transcribe(pc, scanText(j.rows, pc.first_page, last), w);
          used.add(model);
          texts.push(text);
          const got = parse(text);
          if (pc.first_page === 1) title = got.title;
          for (const pg of got.pages) if (pg.page >= 1 && pg.page <= pc.pages) pages.push({ page: pg.page + pc.first_page - 1, text: pg.text });
        }
        fs.rmSync(path.dirname(pieces[0].file), { recursive: true, force: true });
        const result: UrduPart = { book_code: j.code, part: j.part, title, pages, model: [...used].join(","), overlap: Number(overlap(texts.join("\n"), j.tess).toFixed(3)), source_url: j.url };
        fs.mkdirSync(path.dirname(j.out), { recursive: true });
        fs.writeFileSync(j.out, JSON.stringify(result, null, 1));
        done++;
        console.log(`  ${j.code}/${j.part}: ${pages.length} pages in ${pieces.length} pieces, overlap ${result.overlap}, ${result.model}, ${Math.round((Date.now() - t0) / 1000)}s  [${done}/${done + todo.length}]`);
      } catch (err) {
        if ((err as Error).message === "QUOTA") {
          stopped = true;
          console.warn("All models are out of daily quota. Run again after the reset (about 13:30 IST); finished parts are kept.");
          return;
        }
        console.warn(`  ${j.code}/${j.part}: failed (${(err as Error).message.slice(0, 120)}); will retry next run`);
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, (_, w) => worker(w)));
  const all = jobs.filter((j) => fs.existsSync(j.out)).length;
  console.log(`Done: ${all}/${jobs.length} parts transcribed.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
