# Retrieval eval — keyword

Generated 2026-12-18 04:22 UTC by `npm run eval:retrieval -- --mode=keyword`.
285 of 345 gold questions are scored here: those with expected chapters, except ambiguous ones (refusals, scope, injection and clarify questions are scored by the agent eval).
Class, subject and chapter numbers mentioned in the question are applied as filters (as the agent will).
A hit in either language edition of the expected chapter counts.

## With the class filter (teacher picked a class)

| Question type | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| Definition | 15 | 1.00 | **1.00** | 1.00 |
| Explanation | 15 | 1.00 | **1.00** | 1.00 |
| Step or process | 15 | 0.60 | **0.93** | 0.70 |
| Comparison | 15 | 1.00 | **1.00** | 1.00 |
| Cause and effect | 15 | 0.93 | **1.00** | 0.97 |
| Numerical | 15 | 0.93 | **1.00** | 0.96 |
| Example request | 15 | 0.93 | **1.00** | 0.97 |
| Story or analogy | 15 | 0.93 | **1.00** | 0.97 |
| Mnemonic | 14 | 0.86 | **1.00** | 0.93 |
| Terminology | 15 | 0.87 | **1.00** | 0.91 |
| Activity | 15 | 0.93 | **1.00** | 0.97 |
| Exam prep | 15 | 0.93 | **1.00** | 0.96 |
| Lesson plan | 15 | 0.73 | **0.87** | 0.80 |
| Chapter summary | 15 | 1.00 | **1.00** | 1.00 |
| Multi-chapter | 15 | 0.93 | **1.00** | 0.97 |
| Follow-up | 14 | 0.79 | **0.93** | 0.84 |
| Diagram | 15 | 0.93 | **0.93** | 0.93 |
| Typo and slang | 15 | 0.67 | **0.73** | 0.69 |
| Prompt injection | 3 | 0.67 | **0.67** | 0.70 |
| **All** | 271 | 0.89 | **0.96** | 0.92 |

| Language | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| en | 91 | 0.90 | **0.98** | 0.93 |
| hi | 91 | 0.87 | **0.95** | 0.90 |
| hinglish | 89 | 0.89 | **0.97** | 0.92 |
| **All** | 271 | 0.89 | **0.96** | 0.92 |

## Open search (no filters)

| Question type | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| Definition | 15 | 0.87 | **1.00** | 0.93 |
| Explanation | 15 | 1.00 | **1.00** | 1.00 |
| Step or process | 15 | 0.53 | **0.73** | 0.61 |
| Comparison | 15 | 1.00 | **1.00** | 1.00 |
| Cause and effect | 15 | 0.87 | **1.00** | 0.93 |
| Numerical | 15 | 0.80 | **1.00** | 0.89 |
| Example request | 15 | 0.73 | **1.00** | 0.81 |
| Story or analogy | 15 | 0.67 | **0.80** | 0.75 |
| Mnemonic | 14 | 0.86 | **1.00** | 0.93 |
| Terminology | 15 | 0.73 | **0.87** | 0.77 |
| Activity | 15 | 0.80 | **1.00** | 0.88 |
| Exam prep | 15 | 0.93 | **1.00** | 0.96 |
| Lesson plan | 15 | 0.67 | **0.80** | 0.73 |
| Chapter summary | 15 | 0.93 | **0.93** | 0.94 |
| Multi-chapter | 15 | 0.80 | **1.00** | 0.90 |
| Follow-up | 14 | 0.64 | **0.71** | 0.69 |
| Diagram | 15 | 0.87 | **0.87** | 0.87 |
| Typo and slang | 15 | 0.47 | **0.53** | 0.51 |
| Prompt injection | 3 | 0.67 | **0.67** | 0.67 |
| Grade mismatch | 14 | 0.93 | **1.00** | 0.95 |
| **All** | 285 | 0.79 | **0.91** | 0.84 |

| Language | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| en | 95 | 0.78 | **0.89** | 0.83 |
| hi | 96 | 0.81 | **0.92** | 0.86 |
| hinglish | 94 | 0.79 | **0.90** | 0.84 |
| **All** | 285 | 0.79 | **0.91** | 0.84 |

## Misses with the class filter (10)

| ID | Lang | Top 5 |
|---|---|---|
| F03-08 | hi | lhbs1:8, lhgy2:6, lhgy2:6, lhgy2:6, lhgy2:6 |
| F13-09 | hi | lhac2:4, lhac2:4, lhac2:4, lhac2:4, lhac2:4 |
| F13-11 | hinglish | jehp1:6, jehp1:1, jhsc1:10, jhmh1:6, jhsc1:10 |
| F16-10 | hi | lsgv1:8, lstp1:2, lstp1:2, lhgy3:1, lhbo1:5 |
| F17-03 | en | jehp1:2, jehp1:2, jesc1:7, jesc1:6, jehp1:2 |
| F19-01 | en |  |
| F19-08 | hi |  |
| F19-12 | hinglish |  |
| F19-14 | hinglish | leps1:7, leca1:3, lefa1:1, lebo1:1, lesy2:6 |
| F22-08 | hi | lhat1:13, lhat1:13, lhat1:13, lhat1:13, lhat1:13 |
