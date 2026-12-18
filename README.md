# Panda Teacher Companion

An AI agent for teachers. Pick any CBSE Class 10 or 12 topic and get a ready-to-teach kit in English or Hindi: simple and detailed explanations, examples, stories, mnemonics, key terms, common misconceptions, a classroom activity and exam questions. Every fact is grounded in the NCERT textbook, with the page it came from.

Team **Render Nest** · unofficial entry to the LearningPanda National AI Agents Hackathon 2026 (build window 18–25 Dec 2026).

> **Status: in progress (Day 1 of 8).** Skeleton and data loading are done. The agent, evaluation and teaching UI are being built this week. See [PLAN.md](PLAN.md) and [CHANGELOG.md](CHANGELOG.md).

## Setup

Requires Node 22+ and a local checkout of the processed NCERT data.

```bash
git clone https://github.com/mithulpranav24012008/learning-panda-teachers-helper.git
git clone https://github.com/mithulpranav24012008/ncert-cbse-10-12.git
cd learning-panda-teachers-helper
npm install
cp .env.example .env.local      # then add your Gemini API key
npm run ingest                  # build data/processed and the search index
npm test
npm run dev                     # http://localhost:3000
```

If the data repo is somewhere else, set `DATA_REPO_PATH` in `.env.local` or the shell.

## Scripts

| Command | What it does |
|---|---|
| `npm run ingest` | Runs all ingestion steps below |
| `npm run ingest:load` | Reads the data repo, re-chunks, links English and Hindi editions, cleans chapter titles |
| `npm run ingest:fts` | Builds the SQLite FTS5 keyword index |
| `npm run ingest:verify` | Checks chunks and writes [docs/ingest-report.md](docs/ingest-report.md) |
| `npm test` | Unit tests |

## Documentation

- [docs/data-sources.md](docs/data-sources.md): where the textbook data comes from, and the rights statement
- [docs/ai-tools.md](docs/ai-tools.md): AI tools used (required declaration)
- [docs/design-tokens.md](docs/design-tokens.md): colours and fonts read from the LearningPanda site

## License

Code: MIT. The NCERT textbook content is not covered by this license and remains © NCERT.
