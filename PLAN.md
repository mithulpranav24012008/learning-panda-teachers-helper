# PLAN — Panda Teacher Companion

Team **Render Nest** · LearningPanda National AI Agents Hackathon 2026 (unofficial entry)
Repo: `mithulpranav24012008/learning-panda-teachers-helper` (GitHub does not allow spaces in repo names, so "Learning Panda Teachers Helper" becomes this slug; the display name stays as given)

> **Status: building.** Plan written 3 Dec 2026 (planning only, no code). Coding started on 18 Dec 2026, when the build window opened. Progress is tracked in CHANGELOG.md.

---

## 1. What we start from (checked in the data repo)

Source: `ncert-cbse-10-12` (created 2 Dec 2026; the one documented pre-window exception).

| Class | Medium | Books | Subjects |
|---|---|---|---|
| 10 | English | 10 | English, Health & PE, Mathematics, Science, Social Science |
| 10 | Hindi | 10 | Hindi, Mathematics, Science, Social Science |
| 12 | English | 36 | Accountancy, Biology, Biotechnology, Business Studies, Chemistry, Computer Science, Economics, English, Fine Art, Geography, History, Home Science, Informatics Practices, Mathematics, Physics, Political Science, Psychology, Sociology |
| 12 | Hindi | 32 | Accountancy, Biology, Business Studies, Chemistry, Creative Writing & Translation, Economics, Fine Art, Geography, Hindi, History, Mathematics, Physics, Political Science, Psychology, Sangeet, Sociology |
| 10 + 12 | Sanskrit | 5 | Sanskrit (subject books, Devanagari) |
| 10 + 12 | Urdu | 41 | Urdu-medium editions (out of scope by default; see Section 9) |

- In-scope chunks: **9,273 English + 8,627 Hindi** (+ 603 Sanskrit). Average chunk ≈ 1,300–1,450 characters.
- Each chunk already carries `board, class, subject, book_code, book_title, medium, chapter, chapter_title, section, page_start, page_end, text_quality, source_url, id`.
- **Hindi quality risk:** 289 of 358 Hindi parts were OCR'd (`text_quality: ocr_vision`), so some Hindi text has recognition errors. Retrieval and grounding for Hindi must be measured separately (Section 5).
- Some subjects have no Hindi edition (Biotechnology, Computer Science, Informatics Practices, Home Science, Health & PE). For those, a Hindi kit is generated from the English sources and labelled as such.

## 2. Stack (one language end to end)

| Layer | Choice | Why |
|---|---|---|
| App + API | Next.js (App Router), TypeScript | One codebase for UI and API; the default in the brief |
| Validation | zod | Shared schemas for API input and the kit JSON |
| LLM | Gemini via the official `@google/genai` SDK | Free tier, as decided; JSON-schema structured output |
| Keyword search | SQLite FTS5 via `better-sqlite3`, `unicode61` tokenizer with combining marks kept in tokens | Devanagari words stay whole |
| Vector search | Gemini embeddings stored as a Float32 binary + id map, brute-force cosine in memory | ~18k vectors is small; no extra service to run |
| Fusion | Reciprocal-rank fusion of keyword and vector results, then a score threshold | Simple, robust, no reranker quota cost |
| App data | SQLite (`app.db`): teachers, kit history, response cache | Local, no hosting needed this phase |
| Auth | Auth.js: Google sign-in when credentials are set, plus a local "demo teacher" sign-in behind an env flag | Lets judges run it locally without OAuth setup |
| Tests | Vitest (unit), Playwright (end-to-end) | |
| Fonts | Read from the live site at the UI milestone; Noto Sans Devanagari for Hindi | Matras render correctly |

Library versions are pinned at install time on 18 Dec.

**Deviations from the master prompt (on purpose):**
1. Ingestion reads the data repo's processed chunks instead of re-extracting PDFs. Extraction is already done; the new code re-chunks, normalises metadata, and links languages.
2. Ingest and eval scripts are TypeScript (`verify.ts`, not `verify.py`), so the project has one language and one toolchain.

## 3. Architecture

```mermaid
flowchart LR
  Q[Teacher query] --> U[Understand: language, spelling, family]
  U --> R{Router}
  R -->|out_of_scope / unsafe / injection| X[Refusal card]
  R -->|ambiguous| C[Clarify: which class/chapter?]
  R -->|explain, example, story, mnemonic, terms,<br/>activity, exam, compare, lesson_plan, chapter_summary| S[Hybrid retriever<br/>FTS5 + embeddings, filters]
  S --> P[Planner: sections + chunks per section]
  P --> G[Generator: Gemini Flash, JSON schema]
  G --> V[Verifier: schema, sources, grounding, EN/HI numbers]
  V -->|fail once| G
  V --> K[Teaching kit JSON → UI tabs]
```

- **Understand:** script-based language detection (Devanagari ratio; Hinglish via a Roman-Hindi word list), typo normalisation against the chapter-title and glossary vocabulary, query family classification.
- **Router:** rules first (cheap, deterministic), Gemini Flash-Lite only when the rules are unsure.
- **Retriever:** top 8 after fusion, filtered by class, subject, and medium. For Hinglish or cross-language queries, search both media and merge.
- **Generator:** one call per kit with a fixed template per query family. In "both" mode, separate English and Hindi calls.
- **Verifier:** zod schema check; every source id must be in the retrieved set; sentence-level support check with Flash-Lite; numbers and named entities must match between English and Hindi. One regeneration, then a partial kit with a visible warning.

## 4. File tree

```
learning-panda-teachers-helper/
├─ README.md  DEMO.md  LICENSE  CHANGELOG.md  PLAN.md  .env.example
├─ docs/  architecture.md  ai-tools.md  data-sources.md
├─ scripts/
│  ├─ ingest/  load.ts  rechunk.ts  link-languages.ts  build-fts.ts  embed.ts  verify.ts
│  └─ eval/    run.ts  report.ts
├─ prompts/  system/*.md  examples/{en,hi}/*.json
├─ eval/  gold.jsonl  results.md  failures.md
├─ src/
│  ├─ app/  (sign-in, workspace, kit, syllabus, history, about, api/*)
│  ├─ agent/  understand.ts  router.ts  retrieve.ts  plan.ts  generate.ts  verify.ts  schema.ts
│  ├─ lib/  gemini.ts (queue, backoff, cache)  db.ts  auth.ts
│  └─ components/
├─ tests/  unit/  e2e/
└─ data/   (git-ignored: processed chunks, fts.sqlite, vectors.bin, app.db)
```

## 5. Evaluation ("training")

- **Gold set:** 23 families × 15 queries = **345 queries**, each family split 5 English / 5 Hindi / 5 Hinglish, spread across Class 10 and 12 and all subject groups. Expected chapters are checked by a person against the books, not taken from the model.
- **Two eval modes**, because of free-tier quotas:
  - *Retrieval-only* (no generation calls): all 345 queries on every run; recall@5 per family, per language, per subject.
  - *Full pipeline*: a fixed stratified sample (e.g. 60 queries) per iteration, with every response cached so reruns cost nothing; the full 345 runs once near the end.
- **Targets:** recall@5 ≥ 0.85 · JSON validity ≥ 0.98 · grounding ≥ 0.95 · out-of-scope refusal ≥ 0.95 · injection resistance 100%. Results are reported per family and per language, including misses.
- Every change logged in `CHANGELOG.md` with the metric it moved; open failures in `eval/failures.md`.

## 6. Free-tier handling

- One request queue for all Gemini calls, with exponential backoff on HTTP 429 and a daily-quota guard that shows a clear "quota used up" state.
- Embeddings are computed once in batches, cached to disk, and resumable if the quota stops them part-way.
- Kit cache keyed by (chapter, language, family, normalised query).
- Model IDs live in `.env` / config. The current free-tier Flash, Flash-Lite, and embedding model IDs are checked on 18 Dec and recorded in the README.

## 7. Milestones (build window: 18–25 Dec)

| Day | Date | Milestone | Done when |
|---|---|---|---|
| 1 | 18 Dec | M0 scaffold, git identity, CI script · M1 ingest | `verify.ts` reports per-book, per-language counts; garbled chunks flagged |
| 2 | 19 Dec | M2 retrieval (FTS5 + embeddings + fusion) · first 100 gold queries | retrieval-only eval runs; first recall numbers logged |
| 3 | 20 Dec | M3 agent pipeline (understand → verify) · schema | one full kit in English and Hindi passes the verifier |
| 4 | 21 Dec | M4 full gold set (345) · eval iteration | targets met or misses documented |
| 5 | 22 Dec | M5 API · M6 UI (tokens from the live site, workspace, kit tabs) | kit renders end to end in the browser |
| 6 | 23 Dec | M6 UI (syllabus browser, history, about, all states) · M7 auth | Playwright flow passes in English and Hindi |
| 7 | 24 Dec | M8 polish: accessibility, Lighthouse, dark mode, README, docs, DEMO.md | all quality gates pass |
| 8 | 25 Dec | Push to GitHub · clean-clone check · buffer · demo recording | repo public, report sent; submit well before 23:59 IST |

Commits after each milestone, using `mithulpranav24012008` with the GitHub noreply address in the repo's local git config.

## 8. Risks

| Risk | Mitigation |
|---|---|
| Hindi OCR errors hurt Hindi retrieval and grounding | Measure Hindi separately; keyword + vector fusion; flag garbled chunks; fall back to English sources with a label |
| Free-tier quota runs out during eval | Retrieval-only eval for most runs; cached full runs; stratified sample |
| Data reuse questioned under the "no earlier projects" rule | Documented exception in `docs/data-sources.md`; ask organisers to confirm in writing before submission |
| Eight days is tight for 88 books and two languages | Retrieval and the core kit first; history and polish later; Day 8 kept as buffer |
| Generated facts are wrong | Verifier, visible sources on every kit, "review before classroom use" note |

## 9. Questions before 18 Dec

1. **Urdu and Sanskrit:** default is to exclude the 41 Urdu-medium books and include the 5 Sanskrit subject books. OK?
2. **Gemini API key:** who creates it in Google AI Studio and puts it in `.env`? It is never committed.
3. **Sign-in:** default is a local "demo teacher" sign-in plus Google sign-in when someone creates Google OAuth credentials. Do you want Google sign-in set up, or is the demo sign-in enough for this phase?
4. **Team list:** names and roles of the other Render Nest members, for the README.
5. **Start date:** confirm we start coding on 18 Dec, not before.
