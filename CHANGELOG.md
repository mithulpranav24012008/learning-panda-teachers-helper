# Changelog

Each entry notes the evaluation metric it moved, once the eval harness exists (Day 2+).

## 18 Dec 2026 — Day 2 (part 1): search and the retrieval eval

- Gemini models checked against the live model list: generation `gemini-3.8-flash`, fast `gemini-3.5-flash-lite`, embeddings `gemini-embedding-001` (768 dims). `gemini-2.5-flash` is retired for new users.
- Shared Gemini client with retry/backoff for 429/503 and a clear error when the daily quota is used up.
- Keyword search with class/subject/medium/chapter filters; query cleaning for English, Hindi and Hinglish.
- Query hints: class, subject, chapter number and book part read from the question (English and Hindi, including Devanagari digits).
- Vector search and reciprocal-rank fusion (ready; waiting for embeddings).
- Resumable embedding run. Free-tier limit is embedding tokens per minute, so the full run takes several hours.
- Retrieval eval over the gold set, with and without the class filter.
- Gold set fixes after checking the books: "conurbation" is not in any current book (F10-15 now asks about "hamleted settlement"); radioactive half-life was removed from Class 12 Physics (F06-13 now expects Chemical Kinetics); F12-15 also accepts the India trade chapter. Ambiguous questions are scored by the agent eval, not here.

| Retrieval (recall@5) | Class filter | Open |
|---|---|---|
| Keyword only, first run | 0.942 | 0.882 |
| + query hints, gold fixes, ambiguous excluded | **0.963** | **0.909** |

Target: 0.85. Remaining misses are typos and a few Hindi questions; vector search should cover these.

## 18 Dec 2026 — Day 1: skeleton and data loading

- Project skeleton from the official Next.js starter (TypeScript, App Router, Tailwind).
- Design tokens and fonts (Plus Jakarta Sans, Inter, Noto Sans Devanagari) from the LearningPanda site, with our own dark mode.
- Ingestion: load English, Hindi and Sanskrit NCERT Class 10/12 books, re-chunk to ~420 tokens with 50-token overlap, link English↔Hindi editions, clean chapter titles with curated overrides.
- Keyword index: SQLite FTS5 with a tokenizer that keeps Devanagari matras inside words.
- Ingest report with per-book counts and quality flags.
- Unit tests for the chunker, title cleaning and chunk checks.
