# Data sources and rights

## Textbooks

- **What:** NCERT textbooks for CBSE Class 10 and Class 12, current editions, English and Hindi medium (plus the Sanskrit subject books). Urdu-medium editions are not used in this phase.
- **Rights:** the team states that the books are available to us for this use through LearningPanda. Statement recorded on 18 Dec 2026.
- **Original source:** https://ncert.nic.in/textbooks.php. The textbooks remain © NCERT.

## Processed text (the one pre-window item)

- **Repository:** https://github.com/mithulpranav24012008/ncert-cbse-10-12
- **Created:** 2 Dec 2026, before the hackathon build window (18–25 Dec 2026).
- **What it contains:** text extracted from the NCERT PDFs and split into chapters and chunks. Data only.
- **How this project uses it:** `scripts/ingest/load.ts` reads it from a local checkout (`DATA_REPO_PATH`), re-chunks it, links English and Hindi editions, cleans chapter titles, and builds the search index. All of that code, and every other file in this repository, was written during the build window. No code from the data repository is used.
- **Not committed here:** the processed chunks and indexes are generated into `data/`, which is git-ignored. Run `npm run ingest` to rebuild them.

We have asked the organisers to confirm that using this pre-window dataset is acceptable.

## Curated metadata

`data-overrides/chapter-titles.json` holds corrected chapter titles for chapters whose extracted titles were wrong or missing. These are our own metadata, written from the books' contents pages.

## Coverage

See `docs/ingest-report.md` (generated) for books, chunk counts and quality flags per book.
