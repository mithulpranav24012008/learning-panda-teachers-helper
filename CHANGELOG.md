# Changelog

Each entry notes the evaluation metric it moved, once the eval harness exists (Day 2+).

## 18 Dec 2026 — Day 1: skeleton and data loading

- Project skeleton from the official Next.js starter (TypeScript, App Router, Tailwind).
- Design tokens and fonts (Plus Jakarta Sans, Inter, Noto Sans Devanagari) from the LearningPanda site, with our own dark mode.
- Ingestion: load English, Hindi and Sanskrit NCERT Class 10/12 books, re-chunk to ~420 tokens with 50-token overlap, link English↔Hindi editions, clean chapter titles with curated overrides.
- Keyword index: SQLite FTS5 with a tokenizer that keeps Devanagari matras inside words.
- Ingest report with per-book counts and quality flags.
- Unit tests for the chunker, title cleaning and chunk checks.
