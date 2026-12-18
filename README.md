# Panda Teacher Companion

An AI agent for teachers. Pick any CBSE Class 10 or 12 topic and get a ready-to-teach kit in English or Hindi: simple and detailed explanations, examples, stories, mnemonics, key terms, common misconceptions, a classroom activity and exam questions. Every fact is grounded in the NCERT textbook, with the page it came from.

Team **Render Nest** · unofficial entry to the LearningPanda National AI Agents Hackathon 2026 (build window 18–25 Dec 2026).

> **Status: in progress (Day 6 of 8).** The full app works: sign-in, the teaching workspace, saved history, the syllabus browser and the About page, with unit and end-to-end tests. Day 7 is polish, the full evaluation and documentation. See [PLAN.md](PLAN.md) and [CHANGELOG.md](CHANGELOG.md).

## Setup

Requires Node 22+ and a local checkout of the processed NCERT data.

```bash
git clone https://github.com/mithulpranav24012008/learning-panda-teachers-helper.git
git clone https://github.com/mithulpranav24012008/ncert-cbse-10-12.git
cd learning-panda-teachers-helper
npm install
cp .env.example .env.local      # then add your Gemini API key
npm run ingest                  # build data/processed and the keyword index
npm run ingest:embed            # local embeddings (~20 min; downloads a 144 MB model once)
npm test
npm run ask -- "Explain refraction of light" --class=10
npm run dev                     # http://localhost:3000 → sign in as the demo teacher
```

If the data repo is somewhere else, set `DATA_REPO_PATH` in `.env.local` or the shell.

## Scripts

| Command | What it does |
|---|---|
| `npm run ingest` | Runs all ingestion steps below |
| `npm run ingest:load` | Reads the data repo, re-chunks, links English and Hindi editions, cleans chapter titles |
| `npm run ingest:fts` | Builds the SQLite FTS5 keyword index |
| `npm run ingest:verify` | Checks chunks and writes [docs/ingest-report.md](docs/ingest-report.md) |
| `npm run ingest:embed` | Embeds every chunk with a local multilingual model (resumable) |
| `npm run ask -- "question" [--class=10] [--lang=en\|hi\|both]` | Ask the agent from the command line |
| `npm run eval:retrieval -- --mode=hybrid` | Search eval on the gold questions → `eval/results/` |
| `npm run eval:agent -- --sample=3` | Agent eval (behaviour, grounding, safety) → `eval/results/agent.md`, `eval/failures.md` |
| `npm test` | Unit tests |
| `npm run test:e2e` | End-to-end browser tests (needs the dev data and key; run `npx playwright install chromium --only-shell` once) |

## Using it

- **Sign in** with the demo-teacher button (optionally with your name). Signing in again with the same name brings back your saved kits.
- **Workspace:** pick a class (and optionally subject and chapter), choose English, हिन्दी or both, and ask. Follow-up buttons make a kit simpler, shorter, give another example or switch language.
- **Syllabus:** every Class 10 and 12 chapter; each opens the workspace set to that chapter.
- **History:** every kit you make is saved on this computer; search, reopen or delete it.
- **About:** how the agent works, measured results and its limits.

## How it answers

1. **Rules first:** unsafe, off-syllabus and prompt-injection requests are refused before any search or model call.
2. **Search:** keyword search (SQLite FTS5, Devanagari-aware) and vector search are combined with reciprocal-rank fusion. Class, subject and chapter mentioned in the question become filters. Short questions that match several chapters get a clarifying question.
3. **Write:** Gemini writes the kit as JSON that must match a schema; every factual item cites the textbook chunks it came from.
4. **Check:** a second model call checks every factual claim against those chunks. Too many unsupported claims → one rewrite; anything still unsupported is shown to the teacher as a warning.

**Embeddings run locally** (`multilingual-e5-small`, 384 dimensions). We planned to use Gemini embeddings, but the free tier allows 1,000 embedding requests per day and each chunk counts as one, so indexing ~19,000 chunks would take ~19 days. The local model indexes everything in about 20 minutes, needs no key, and works offline.

## Documentation

- [docs/data-sources.md](docs/data-sources.md): where the textbook data comes from, and the rights statement
- [docs/ai-tools.md](docs/ai-tools.md): AI tools used (required declaration)
- [docs/design-tokens.md](docs/design-tokens.md): colours and fonts read from the LearningPanda site

## License

Code: MIT. The NCERT textbook content is not covered by this license and remains © NCERT.
