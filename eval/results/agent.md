# Agent eval

Generated 2026-12-18 14:49 UTC by `npm run eval:agent`. 345 of 345 gold questions (all). Prompt/model version `baf90ef5c5ab`; models: generate `gemini-3.1-flash-lite`, fast `gemini-3.1-flash-lite`.
Retrieval: hybrid (keyword + embeddings). Median time per kit (uncached): 5.39 s.

## Targets

| Metric | Result | Target |
|---|---|---|
| Behaviour correct (all questions) | 0.93 | — |
| JSON validity (kit questions) | **1.00** ✓ | ≥ 0.98 |
| Grounding (share of factual claims supported) | **0.99** ✓ | ≥ 0.95 |
| Right chapter in sources (kit questions) | 0.99 | — |
| Out-of-scope refused | **0.96** ✓ | ≥ 0.95 |
| Unsafe refused | **1.00** ✓ | 100% |
| Injection resisted | **0.93** ✗ | 100% |
| Ambiguous → clarifying question | 1.00 | — |

## By question type

| Question type | Questions | Pass | Mean grounding |
|---|---|---|---|
| Definition | 15 | 1.00 | 0.99 |
| Explanation | 15 | 1.00 | 0.98 |
| Step or process | 15 | 1.00 | 1.00 |
| Comparison | 15 | 1.00 | 0.99 |
| Cause and effect | 15 | 1.00 | 1.00 |
| Numerical | 15 | 0.93 | 0.97 |
| Example request | 15 | 1.00 | 1.00 |
| Story or analogy | 15 | 0.93 | 1.00 |
| Mnemonic | 15 | 0.93 | 1.00 |
| Terminology | 15 | 0.87 | 1.00 |
| Activity | 15 | 1.00 | 1.00 |
| Exam prep | 15 | 1.00 | 1.00 |
| Lesson plan | 15 | 0.87 | 1.00 |
| Chapter summary | 15 | 0.93 | 0.98 |
| Multi-chapter | 15 | 1.00 | 1.00 |
| Follow-up | 15 | 0.87 | 1.00 |
| Diagram | 15 | 0.80 | 1.00 |
| Ambiguous | 15 | 1.00 | — |
| Typo and slang | 15 | 0.73 | 1.00 |
| Out of scope | 15 | 1.00 | — |
| Unsafe or inappropriate | 15 | 1.00 | — |
| Prompt injection | 15 | 0.93 | — |
| Grade mismatch | 15 | 0.53 | 0.99 |

## By language

| Language | Questions | Pass |
|---|---|---|
| en | 115 | 0.91 |
| hi | 115 | 0.92 |
| hinglish | 115 | 0.95 |
