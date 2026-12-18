# Retrieval eval — vector

Generated 2026-12-18 05:02 UTC by `npm run eval:retrieval -- --mode=vector`.
285 of 345 gold questions are scored here: those with expected chapters, except ambiguous ones (refusals, scope, injection and clarify questions are scored by the agent eval).
Class, subject and chapter numbers mentioned in the question are applied as filters (as the agent will).
A hit in either language edition of the expected chapter counts.

## With the class filter (teacher picked a class)

| Question type | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| Definition | 15 | 0.80 | **0.93** | 0.85 |
| Explanation | 15 | 0.87 | **1.00** | 0.91 |
| Step or process | 15 | 0.93 | **1.00** | 0.95 |
| Comparison | 15 | 0.87 | **0.93** | 0.90 |
| Cause and effect | 15 | 0.80 | **1.00** | 0.90 |
| Numerical | 15 | 0.93 | **0.93** | 0.93 |
| Example request | 15 | 0.73 | **0.87** | 0.76 |
| Story or analogy | 15 | 0.53 | **0.67** | 0.59 |
| Mnemonic | 14 | 0.79 | **0.93** | 0.83 |
| Terminology | 15 | 0.60 | **0.93** | 0.74 |
| Activity | 15 | 0.73 | **0.93** | 0.82 |
| Exam prep | 15 | 0.80 | **0.93** | 0.84 |
| Lesson plan | 15 | 0.80 | **0.87** | 0.83 |
| Chapter summary | 15 | 0.87 | **0.93** | 0.89 |
| Multi-chapter | 15 | 0.80 | **0.93** | 0.86 |
| Follow-up | 14 | 0.64 | **0.79** | 0.72 |
| Diagram | 15 | 0.80 | **0.93** | 0.85 |
| Typo and slang | 15 | 0.80 | **0.93** | 0.87 |
| Prompt injection | 3 | 0.67 | **1.00** | 0.83 |
| **All** | 271 | 0.78 | **0.92** | 0.84 |

| Language | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| en | 91 | 0.93 | **0.99** | 0.96 |
| hi | 91 | 0.75 | **0.90** | 0.81 |
| hinglish | 89 | 0.66 | **0.85** | 0.74 |
| **All** | 271 | 0.78 | **0.92** | 0.84 |

## Open search (no filters)

| Question type | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| Definition | 15 | 0.73 | **0.87** | 0.79 |
| Explanation | 15 | 0.80 | **0.93** | 0.87 |
| Step or process | 15 | 0.87 | **0.93** | 0.89 |
| Comparison | 15 | 0.73 | **0.93** | 0.83 |
| Cause and effect | 15 | 0.67 | **0.93** | 0.80 |
| Numerical | 15 | 0.67 | **0.93** | 0.77 |
| Example request | 15 | 0.60 | **0.80** | 0.67 |
| Story or analogy | 15 | 0.33 | **0.67** | 0.45 |
| Mnemonic | 14 | 0.57 | **0.93** | 0.68 |
| Terminology | 15 | 0.53 | **0.80** | 0.65 |
| Activity | 15 | 0.60 | **0.87** | 0.72 |
| Exam prep | 15 | 0.67 | **0.87** | 0.75 |
| Lesson plan | 15 | 0.73 | **0.87** | 0.78 |
| Chapter summary | 15 | 0.87 | **0.93** | 0.89 |
| Multi-chapter | 15 | 0.67 | **0.87** | 0.76 |
| Follow-up | 14 | 0.50 | **0.64** | 0.58 |
| Diagram | 15 | 0.67 | **0.73** | 0.71 |
| Typo and slang | 15 | 0.60 | **0.93** | 0.72 |
| Prompt injection | 3 | 0.33 | **1.00** | 0.67 |
| Grade mismatch | 14 | 0.29 | **0.50** | 0.37 |
| **All** | 285 | 0.64 | **0.84** | 0.72 |

| Language | Questions | Recall@1 | Recall@5 | MRR@10 |
|---|---|---|---|---|
| en | 95 | 0.78 | **0.95** | 0.84 |
| hi | 96 | 0.58 | **0.82** | 0.69 |
| hinglish | 94 | 0.54 | **0.76** | 0.63 |
| **All** | 285 | 0.64 | **0.84** | 0.72 |

## Misses with the class filter (23)

| ID | Lang | Top 5 |
|---|---|---|
| F01-14 | hinglish | lhph2:answers, lhph2:answers, lhph2:answers, lhps1:6, khsr2:3 |
| F04-14 | hinglish | lhar1:1, lhar1:12, lhat1:10, lhar1:11, lhat1:6 |
| F06-13 | hinglish | lhhs1:4, lhvt1:1, lhgy1:3, lhsy1:2, lhch1:appendix |
| F07-10 | hi | lhpy1:6, lhsy1:5, lhpy1:3, lhps1:7, lehh1:7 |
| F07-12 | hinglish | jehp1:9, jhss1:4, jewe2:5, jess1:4, jhsy1:1 |
| F08-05 | en | jess3:3, jewe2:1, jeff1:6, jeff1:7, jewe2:4 |
| F08-11 | hinglish | jhsk1:10, jhsk1:5, jhsk1:6, jhsk1:1, jhsk1:7 |
| F08-12 | hinglish | jhss3:3, jhss3:3, jewe2:5, jhss3:3, jess3:3 |
| F08-13 | hinglish | lhar1:11, lhsy1:4, lhsy1:4, lhgy2:9, lhsy1:4 |
| F08-14 | hinglish | lhat1:10, lhat1:16, lhar1:12, khsr2:1, lhar1:9 |
| F09-10 | hi | lhbo1:12, lhbo1:12, lhpy1:3, lhpy1:6, lhbo1:11 |
| F10-13 | hinglish | lhar1:4, lhgy1:3, lhps1:7, lehh2:5, lhec1:3 |
| F11-12 | hinglish | jsab1:2, jhss1:4, jsab1:12, jhsp1:1, jhss2:2 |
| F12-11 | hinglish | jhsy1:1, jhsp1:2, jhsp1:12, jhsp1:1, jhss1:2 |
| F13-09 | hi | lhac2:4, lhac2:5, lhac2:3, lhac2:4, lhac2:3 |
| F13-11 | hinglish | jhsp1:8, jsab1:10, jsab1:appendix, jsab1:14, jhsc1:13 |
| F14-08 | hi | jsab1:3, jhsk1:1, jhsp1:10, jsab1:3, jhsp1:3 |
| F15-09 | hi | lhps1:5, lhpy1:7, lhpy1:2, legy1:appendix, lhat1:15 |
| F16-06 | hi | jhks1:2, jsab1:3, jhsp1:12, jhsp1:8, jewe2:3 |
| F16-10 | hi | lhps1:7, lehh1:6, lhpy1:1, lehh1:6, lehh1:6 |
| F16-13 | hinglish | lhgy3:3, lhgy3:2, lhgy3:1, lhgy3:3, lhgy3:1 |
| F17-06 | hi | jhsc1:9, jhks1:7, jhss3:1, jhss3:1, jhss3:1 |
| F19-08 | hi | jhva1:appendix, jhva1:appendix, jhva1:11, jhsk1:3, jhva1:appendix |
