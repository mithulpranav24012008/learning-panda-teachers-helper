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
| Inheritance and evolution | Class 10 Heredity; Class 12 Evolution | 2 | Bishop & Anderson (1990) |

Coverage is deliberately narrow: only findings we could tie to a specific study. Every citation has been checked against its DOI or ISBN record; 2 findings are confirmed by the paper's abstract and 11 are marked to teachers as "not yet checked against the full text" (books and paywalled papers). See [reference-check.md](reference-check.md). Other chapters fall back to misconceptions the model proposes, which have no research badge and should be reviewed by the teacher. To add an entry, give it a stable id, the chapters (`book_code:chapter`, English-medium), the misconception, the research note, and a reference you have read.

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

## 4. Winning and keeping students' attention

Every kit, whatever the teacher asked for, has a **Hook the class** section written for that exact request: a numerical gets a hook on the problem's situation, exam questions a hook on the idea they test, a mnemonic a hook on why the list is hard to remember. The panel starts with "How to hook your students on: <the teacher's question>". Classroom words in a request ("my students get bored", "ध्यान भटक जाता है") are kept out of the textbook search. The prompt explains why students drift and what the research says helps:

| Why students drift | What the kit gives the teacher | Research |
|---|---|---|
| Minds wander more the longer students only listen, and they remember less | 3–4 **attention resets** (think–pair–share, predict-then-check, show-me boards…), roughly every 8–10 minutes, where every student must respond | Risko et al. (2012); Szpunar et al. (2013); Freeman et al. (2014) |
| No question in their mind | A **hook**: a puzzle, prediction or everyday mystery they cannot yet explain, paid off later in the lesson | Loewenstein (1994); Gruber et al. (2014) |
| The topic seems useless to them | **Why it matters**: links to their own lives, in their words | Hulleman & Harackiewicz (2009), strongest for students who expect to do badly |
| Too much at once | One idea per line in **Say it like this**, words before symbols | Sweller (1988) |
| Being told instead of asked | **Say it like this**: conversational lines the teacher can say, asking before telling | Freeman et al. (2014) |
| Curiosity is lost at the bell | A **cliffhanger** the next lesson answers | Loewenstein (1994) |

**The main part of the tab is "Where students may get distracted, and how to stop it"**: 3–5 moments in this exact lesson, in time order over a 40-minute period (for example "~minute 8, when you write V = IR and start rearranging it"). For each, the kit gives why minds wander there, the warning signs the teacher will see, what to do just before so it does not happen, and how to win attention back if it does. A point is linked to a research finding only when that finding directly explains why; ids the agent was not given are removed.

Two guard rails: the hook and the teacher's lines must be about the topic's core idea, because interesting but irrelevant details lower learning (Harp & Mayer, 1998); and every fact in them is cited and checked against the NCERT pages like the rest of the kit. "8–10 minutes" is a rhythm for breaking up passive listening, not a fixed attention span: the popular "10-minute attention span" is not well supported (Bradbury, 2016).

Live checks: a numerical (a bulb drawing 0.5 A from 220 V) was hooked on why one socket pushes different currents through different bulbs; a reactivity-series mnemonic on why an iron nail strips copper from copper sulphate but not the other way round (9 of 9 facts supported); an English Electricity kit opened with a torch mystery and had 9 of 9 facts supported; a Hindi photosynthesis kit opened with "does the plant eat soil?", used two research misconceptions, and had 7 of 8 facts supported (the eighth is flagged to the teacher).

## 5. Research library

Every hook is built on findings looked up for that request from a library of 35 checked findings from 23 studies, shown to the teacher with quotes and links. See [research-library.md](research-library.md).

## 6. Teachers rate the kits

Each saved kit has a "Rate this kit" checklist (`src/lib/pedagogy/rubric.ts`): facts correct, right level, misconceptions students really have, questions beyond recall, ready to use. `npm run eval:ratings` writes the share of "yes" per item, overall and by subject and language, to `eval/results/ratings.md`. Comments stay private and are not copied into the report.

The automatic eval (`npm run eval:agent`) measures facts and behaviour. The ratings are how teaching quality is measured, and they need real teachers to rate kits.

## References

All checked against their DOI or ISBN records on 19 Dec 2026; details and links in [reference-check.md](reference-check.md).

- Bradbury, N. A. (2016). Attention span during lectures: 8 seconds, 10 minutes, or more? *Advances in Physiology Education*, 40(4), 509–513.
- Freeman, S., Eddy, S. L., McDonough, M., Smith, M. K., Okoroafor, N., Jordt, H., & Wenderoth, M. P. (2014). Active learning increases student performance in science, engineering, and mathematics. *PNAS*, 111(23), 8410–8415.
- Gruber, M. J., Gelman, B. D., & Ranganath, C. (2014). States of curiosity modulate hippocampus-dependent learning via the dopaminergic circuit. *Neuron*, 84(2), 486–496.
- Harp, S. F., & Mayer, R. E. (1998). How seductive details do their damage: A theory of cognitive interest in science learning. *Journal of Educational Psychology*, 90(3), 414–434.
- Hulleman, C. S., & Harackiewicz, J. M. (2009). Promoting interest and performance in high school science classes. *Science*, 326(5958), 1410–1412.
- Loewenstein, G. (1994). The psychology of curiosity: A review and reinterpretation. *Psychological Bulletin*, 116(1), 75–98.
- Risko, E. F., Anderson, N., Sarwal, A., Engelhardt, M., & Kingstone, A. (2012). Everyday attention: Variation in mind wandering and memory in a lecture. *Applied Cognitive Psychology*, 26(2), 234–242.
- Sweller, J. (1988). Cognitive load during problem solving: Effects on learning. *Cognitive Science*, 12(2), 257–285.
- Szpunar, K. K., Khan, N. Y., & Schacter, D. L. (2013). Interpolated memory tests reduce mind wandering and improve learning of online lectures. *PNAS*, 110(16), 6313–6317.
- Anderson, L. W., & Krathwohl, D. R. (Eds.). (2001). *A Taxonomy for Learning, Teaching, and Assessing*. Longman.
- Bishop, B. A., & Anderson, C. W. (1990). Student conceptions of natural selection and its role in evolution. *Journal of Research in Science Teaching*, 27(5), 415–427.
- Driver, R., Squires, A., Rushworth, P., & Wood-Robinson, V. (1994). *Making Sense of Secondary Science: Research into Children's Ideas*. Routledge.
- Goldberg, F. M., & McDermott, L. C. (1986). Student difficulties in understanding image formation by a plane mirror. *The Physics Teacher*, 24(8), 472–481.
- Goldberg, F. M., & McDermott, L. C. (1987). An investigation of student understanding of the real image formed by a converging lens or concave mirror. *American Journal of Physics*, 55(2), 108–119.
- Guesne, E. (1985). Light. In R. Driver, E. Guesne & A. Tiberghien (Eds.), *Children's Ideas in Science*. Open University Press.
- McDermott, L. C., & Shaffer, P. S. (1992). Research as a guide for curriculum development: An example from introductory electricity. Part I: Investigation of student understanding. *American Journal of Physics*, 60(11), 994–1003.
- Shipstone, D. M. (1984). A study of children's understanding of electricity in simple DC circuits. *European Journal of Science Education*, 6(2), 185–198.
