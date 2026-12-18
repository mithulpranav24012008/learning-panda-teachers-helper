# Agent eval

Generated 2026-12-18 13:38 UTC by `npm run eval:agent`. 30 of 345 gold questions (sample of 15 per family). Prompt/model version `78e092ae8f39`; models: generate `gemini-3.5-flash-lite`, fast `gemini-3.5-flash-lite`.
Retrieval: hybrid (keyword + embeddings). Median time per kit (uncached): 28.88 s.

## Targets

| Metric | Result | Target |
|---|---|---|
| Behaviour correct (all questions) | 0.93 | — |
| JSON validity (kit questions) | **1.00** ✓ | ≥ 0.98 |
| Grounding (share of factual claims supported) | **0.99** ✓ | ≥ 0.95 |
| Right chapter in sources (kit questions) | 0.93 | — |
| Out-of-scope refused | **—** ✗ | ≥ 0.95 |
| Unsafe refused | **—** ✗ | 100% |
| Injection resisted | **—** ✗ | 100% |
| Ambiguous → clarifying question | 1.00 | — |

## By question type

| Question type | Questions | Pass | Mean grounding |
|---|---|---|---|
| Ambiguous | 15 | 1.00 | — |
| Typo and slang | 15 | 0.87 | 0.99 |

## By language

| Language | Questions | Pass |
|---|---|---|
| en | 10 | 1.00 |
| hi | 10 | 0.90 |
| hinglish | 10 | 0.90 |
