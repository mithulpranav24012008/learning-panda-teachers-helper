# How the kits use learning research

The model is general-purpose Gemini; it is **not** trained or fine-tuned on student psychology. Teaching quality comes from four things we control, each of which can be checked.

## 1. Documented student misconceptions

`src/lib/pedagogy/misconceptions.ts` holds misconceptions that science-education research has documented again and again, each mapped to its NCERT chapter and to the study it comes from. When a kit includes misconceptions, a lesson plan or an activity, the agent is given the entries for the chapters it retrieved and told to use them first.

- The kit records which entry it used (`research_id`). Ids the agent was not given are removed (`checkResearchIds`), so a kit cannot cite research that does not exist.
- The teacher sees "Documented in research: …" under the misconception, with the full reference and a note on why students think it.
- The **correction** is still a factual claim, so it must cite the NCERT pages and is checked like every other claim.

| Area | Chapters | Entries | Sources |
|---|---|---|---|
| Electric circuits | Class 10 Electricity; Class 12 Current Electricity | 4 | Shipstone (1984); McDermott & Shaffer (1992) |
| Light and vision | Class 10 Light, Human Eye; Class 12 Ray Optics | 3 | Guesne (1985); Goldberg & McDermott (1986, 1987); Driver et al. (1994) |
| Plants, ecosystems, chemical change | Class 10 Life Processes, Our Environment, Chemical Reactions; Class 12 Ecosystem | 4 | Driver et al. (1994) |
| Inheritance and evolution | Class 10 Heredity; Class 12 Evolution | 3 | Bishop & Anderson (1990) |

Coverage is deliberately narrow: only findings we could tie to a specific, checkable study. Other chapters fall back to misconceptions the model proposes, which have no research badge and should be reviewed by the teacher. To add an entry, give it a stable id, the chapters (`book_code:chapter`, English-medium), the misconception, the research note, and a reference you have read.

## 2. Teaching principles in the prompt

`prompts/system/kit.md` ("How students learn") asks for: starting from prior knowledge, concrete before abstract, a worked example then guided and independent practice, small steps, confronting misconceptions directly, retrieval and a final check, and measurable outcomes. These are well-established findings from cognitive and educational psychology; the prompt applies them, it does not cite them.

## 3. Structure that makes the principles visible

| Field | What it is |
|---|---|
| `learning_outcomes` | 2–3 outcomes per kit: "Students will be able to <observable verb> …" |
| `exam.questions[].level` | Bloom's level (revised taxonomy, Anderson & Krathwohl 2001): remember → create. The kit must use at least three levels, including apply or higher; the view shows the spread. |
| `exam.questions[].format` | CBSE format: MCQ, assertion–reason, short, long, case-based. At least one competency-based question per kit. |
| `lesson_plan.prior_knowledge` | What students already know and the opening question that connects to it. |
| `lesson_plan.exit_ticket` | One question every student answers at the end. |

## 4. Teachers rate the kits

Each saved kit has a "Rate this kit" checklist (`src/lib/pedagogy/rubric.ts`): facts correct, right level, misconceptions students really have, questions beyond recall, ready to use. `npm run eval:ratings` writes the share of "yes" per item, overall and by subject and language, to `eval/results/ratings.md`. Comments stay private and are not copied into the report.

The automatic eval (`npm run eval:agent`) measures facts and behaviour. The ratings are how teaching quality is measured, and they need real teachers to rate kits.

## References

- Anderson, L. W., & Krathwohl, D. R. (Eds.). (2001). *A Taxonomy for Learning, Teaching, and Assessing*. Longman.
- Bishop, B. A., & Anderson, C. W. (1990). Student conceptions of natural selection and its role in evolution. *Journal of Research in Science Teaching*, 27(5), 415–427.
- Driver, R., Squires, A., Rushworth, P., & Wood-Robinson, V. (1994). *Making Sense of Secondary Science: Research into Children's Ideas*. Routledge.
- Goldberg, F. M., & McDermott, L. C. (1986). Student difficulties in understanding image formation by a plane mirror. *The Physics Teacher*, 24(8), 472–480.
- Goldberg, F. M., & McDermott, L. C. (1987). An investigation of student understanding of the real image formed by a converging lens or concave mirror. *American Journal of Physics*, 55(2), 108–119.
- Guesne, E. (1985). Light. In R. Driver, E. Guesne & A. Tiberghien (Eds.), *Children's Ideas in Science*. Open University Press.
- McDermott, L. C., & Shaffer, P. S. (1992). Research as a guide for curriculum development: An example from introductory electricity. Part I. *American Journal of Physics*, 60(11), 994–1003.
- Shipstone, D. M. (1984). A study of children's understanding of electricity in simple DC circuits. *European Journal of Science Education*, 6(2), 185–198.
