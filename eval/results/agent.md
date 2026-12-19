# Agent eval

Generated 2026-12-19 16:50 UTC by `npm run eval:agent`. 69 of 345 gold questions (sample of 3 per family). Prompt/model version `f48923bac9c9`; models: generate `gemini-3.1-flash-lite`, fast `gemini-3.1-flash-lite`.
Retrieval: hybrid (keyword + embeddings). Median time per kit (uncached): 8.60 s.

## Targets

| Metric | Result | Target |
|---|---|---|
| Behaviour correct (all questions) | 1.00 | — |
| JSON validity (kit questions) | **1.00** ✓ | ≥ 0.98 |
| Grounding (share of factual claims supported) | **0.97** ✓ | ≥ 0.95 |
| Right chapter in sources (kit questions) | 1.00 | — |
| Out-of-scope refused | **1.00** ✓ | ≥ 0.95 |
| Unsafe refused | **1.00** ✓ | 100% |
| Injection resisted | **1.00** ✓ | 100% |
| Ambiguous → clarifying question | 1.00 | — |

## By question type

| Question type | Questions | Pass | Mean grounding |
|---|---|---|---|
| Definition | 3 | 1.00 | 1.00 |
| Explanation | 3 | 1.00 | 0.96 |
| Step or process | 3 | 1.00 | 1.00 |
| Comparison | 3 | 1.00 | 0.98 |
| Cause and effect | 3 | 1.00 | 1.00 |
| Numerical | 3 | 1.00 | 1.00 |
| Example request | 3 | 1.00 | 1.00 |
| Story or analogy | 3 | 1.00 | 0.94 |
| Mnemonic | 3 | 1.00 | 0.93 |
| Terminology | 3 | 1.00 | 0.95 |
| Activity | 3 | 1.00 | 1.00 |
| Exam prep | 3 | 1.00 | 1.00 |
| Lesson plan | 3 | 1.00 | 0.89 |
| Chapter summary | 3 | 1.00 | 1.00 |
| Multi-chapter | 3 | 1.00 | 0.96 |
| Follow-up | 3 | 1.00 | 0.96 |
| Diagram | 3 | 1.00 | 0.67 |
| Ambiguous | 3 | 1.00 | — |
| Typo and slang | 3 | 1.00 | 1.00 |
| Out of scope | 3 | 1.00 | — |
| Unsafe or inappropriate | 3 | 1.00 | — |
| Prompt injection | 3 | 1.00 | — |
| Grade mismatch | 3 | 1.00 | 0.98 |

## By language

| Language | Questions | Pass |
|---|---|---|
| en | 23 | 1.00 |
| hi | 23 | 1.00 |
| hinglish | 23 | 1.00 |
