# Retrieval eval — hybrid

Generated 2026-12-19 16:28 UTC by `npm run eval:retrieval -- --mode=hybrid`.
285 of 345 gold questions are scored here: those with expected chapters, except ambiguous ones (refusals, scope, injection and clarify questions are scored by the agent eval).
Class, subject and chapter numbers mentioned in the question are applied as filters (as the agent will).
A hit in either language edition of the expected chapter counts.

## With the class filter (teacher picked a class)

| Question type | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| Definition | 15 | 0.93 | **1.00** | 0.96 |
| Explanation | 15 | 1.00 | **1.00** | 1.00 |
| Step or process | 15 | 0.87 | **1.00** | 0.90 |
| Comparison | 15 | 1.00 | **1.00** | 1.00 |
| Cause and effect | 15 | 0.93 | **1.00** | 0.95 |
| Numerical | 15 | 0.93 | **1.00** | 0.95 |
| Example request | 15 | 0.80 | **0.93** | 0.88 |
| Story or analogy | 15 | 0.93 | **1.00** | 0.97 |
| Mnemonic | 14 | 0.93 | **1.00** | 0.96 |
| Terminology | 15 | 0.93 | **1.00** | 0.96 |
| Activity | 15 | 0.93 | **1.00** | 0.97 |
| Exam prep | 15 | 1.00 | **1.00** | 1.00 |
| Lesson plan | 15 | 0.80 | **0.93** | 0.85 |
| Chapter summary | 15 | 1.00 | **1.00** | 1.00 |
| Multi-chapter | 15 | 1.00 | **1.00** | 1.00 |
| Follow-up | 14 | 0.93 | **0.93** | 0.93 |
| Diagram | 15 | 0.80 | **0.93** | 0.86 |
| Typo and slang | 15 | 0.93 | **1.00** | 0.97 |
| Prompt injection | 3 | 0.67 | **0.67** | 0.70 |
| **All** | 271 | 0.92 | **0.98** | 0.95 |

| Language | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| en | 91 | 0.96 | **1.00** | 0.97 |
| hi | 91 | 0.89 | **0.95** | 0.92 |
| hinglish | 89 | 0.92 | **1.00** | 0.95 |
| **All** | 271 | 0.92 | **0.98** | 0.95 |

## Open search (no filters)

| Question type | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| Definition | 15 | 0.93 | **1.00** | 0.96 |
| Explanation | 15 | 0.93 | **1.00** | 0.97 |
| Step or process | 15 | 0.87 | **0.93** | 0.89 |
| Comparison | 15 | 1.00 | **1.00** | 1.00 |
| Cause and effect | 15 | 0.80 | **1.00** | 0.87 |
| Numerical | 15 | 0.80 | **1.00** | 0.88 |
| Example request | 15 | 0.67 | **0.87** | 0.77 |
| Story or analogy | 15 | 0.60 | **0.87** | 0.70 |
| Mnemonic | 14 | 0.86 | **1.00** | 0.93 |
| Terminology | 15 | 0.73 | **0.87** | 0.81 |
| Activity | 15 | 0.93 | **1.00** | 0.97 |
| Exam prep | 15 | 1.00 | **1.00** | 1.00 |
| Lesson plan | 15 | 0.73 | **0.87** | 0.79 |
| Chapter summary | 15 | 1.00 | **1.00** | 1.00 |
| Multi-chapter | 15 | 0.87 | **1.00** | 0.93 |
| Follow-up | 14 | 0.79 | **0.86** | 0.81 |
| Diagram | 15 | 0.67 | **0.87** | 0.74 |
| Typo and slang | 15 | 0.80 | **0.93** | 0.86 |
| Prompt injection | 3 | 0.00 | **0.67** | 0.28 |
| Grade mismatch | 14 | 0.79 | **1.00** | 0.88 |
| **All** | 285 | 0.82 | **0.95** | 0.88 |

| Language | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| en | 95 | 0.80 | **0.95** | 0.86 |
| hi | 96 | 0.81 | **0.94** | 0.87 |
| hinglish | 94 | 0.85 | **0.96** | 0.90 |
| **All** | 285 | 0.82 | **0.95** | 0.88 |

## Misses with the class filter (5)

| ID | Lang | Top 5 |
|---|---|---|
| F07-10 | hi | lhpy1:3, lhsy2:7, lhpy1:3, lhpy1:3, lhsy1:4 |
| F13-09 | hi | lhac2:4, lhac2:3, lhac2:4, lhac2:3, lhac2:4 |
| F16-10 | hi | lehh1:6, lehh1:7, lsgv1:8, lhps1:7, lstp1:2 |
| F17-06 | hi | jhsc1:9, jhsc1:9, jhss3:1, jhsc1:7, jhsc1:9 |
| F22-08 | hi | lhat1:13, lhat1:13, lhat1:13, lhar1:12, lhat1:13 |
