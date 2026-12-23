# Architecture

Panda Teacher Companion is one Next.js 16 app (TypeScript). Search runs locally; Gemini writes and checks the kits.

## System

```mermaid
flowchart LR
  subgraph Browser
    UI[Workspace · Syllabus · History · About]
  end
  subgraph "Next.js server"
    API["/api/query · /api/syllabus · /api/history · /api/auth"]
    AGENT[Agent pipeline]
    SEARCH[Hybrid search]
  end
  subgraph "Postgres (Supabase, or local PGlite without DATABASE_URL)"
    FTS[(chunks + full-text index<br/>18,976 passages + vocabulary)]
    VEC[(pgvector HNSW<br/>multilingual-e5-small, 384 dims)]
    APP[(teachers, kits, notes,<br/>question bank)]
  end
  GEMINI[[Google Gemini API<br/>3.1 Flash-Lite, 3.5 Flash-Lite fallback]]
  UI <--> API --> AGENT --> SEARCH
  SEARCH --> FTS & VEC
  AGENT <--> GEMINI
  API --> APP
```

## How a question is answered

```mermaid
flowchart TD
  Q[Teacher's question + picks<br/>class · subject · chapter · language] --> U[Understand<br/>language EN/HI/Hinglish · intent · follow-up · class/subject/chapter hints]
  U --> R{Rule checks}
  R -->|unsafe| X1[Refusal + safe alternative]
  R -->|prompt injection| X2[Refusal: always grounded, always sourced]
  R -->|off-syllabus / other class| X3[Refusal]
  R -->|ok| S[Hybrid search<br/>Postgres full-text + pgvector, reciprocal-rank fusion<br/>+ spelling correction and textbook synonyms]
  S -->|no hits| X4[Not in the books]
  S --> A{Short question<br/>spanning chapters?}
  A -->|yes| C[Clarifying question with chapter options]
  A -->|no| G[Generate kit per language<br/>sections chosen by intent · JSON schema · every fact cites chunk ids<br/>+ other-language edition of the chapter]
  G --> V[Verify<br/>repair/remove bad citations · fact-check each claim against its sources]
  V -->|> 25% unsupported| G2[Regenerate once with the problems listed]
  V --> K[Kit + numbered sources + warnings]
  G2 --> K
```

## Parts

| Part | Where | Notes |
|---|---|---|
| Ingestion | `scripts/ingest/` | Loads the processed NCERT data repo, re-chunks to ~420 tokens with 50-token overlap, links English ↔ Hindi editions, cleans chapter titles (`data-overrides/`), builds FTS5 + vocabulary, embeds locally |
| Search | `src/lib/search/` | `keyword.ts` (Postgres full-text search, `ts_rank` weighted by chapter title and section), `vector.ts` (pgvector cosine), `hybrid.ts` (fusion), `hints.ts` (class/subject/chapter from the question), `spell.ts` (spelling correction, synonyms) |
| Agent | `src/agent/` | `understand.ts`, `router.ts` (rules), `retrieve.ts`, `generate.ts` (Gemini, structured output, fallback model, timeouts), `verify.ts` (grounding check), `schema.ts` (zod kit schema), `index.ts` (pipeline) |
| Prompts | `prompts/` | System prompts and English/Hindi style examples, written by the team |
| API | `src/app/api/` | Validated with zod, sign-in required, rate-limited, no question text in logs |
| UI | `src/app/`, `src/components/` | Workspace, kit view (tabs, citations, print), syllabus, history, about; English/Hindi interface; light/dark |
| Auth | `src/lib/auth/` | Demo-teacher sign-in, HMAC-signed cookies |
| Evaluation | `eval/`, `scripts/eval/` | 345 gold questions; retrieval eval and agent eval |

## Design choices

- **Grounding first.** The model must cite chunk ids for every factual item, and a second call checks each claim. Stories, analogies and mnemonics are labelled "extra".
- **Rules before models.** Safety, injection and scope checks are deterministic and tested against every gold question, so they cost nothing and cannot be talked around.
- **Local search.** The Gemini free tier allows 1,000 embedding requests a day; the corpus has ~19,000 chunks. A local multilingual model indexes everything in ~20 minutes and keeps search free and offline.
- **Free-tier resilience.** Retries with backoff, a different fallback model on overload (HTTP 503), timeouts on every model call, and clear "busy" / "quota used up" messages.
- **One language end to end.** TypeScript for the app, ingestion, evaluation and tests.
