# Research library

The agent is a teaching specialist because it **looks up** research on how students learn for every request, not because a model was trained. Google no longer offers fine-tuning on the free Gemini API, most of these papers are paywalled, and fine-tuning changes how a model writes rather than what it reliably knows. A searchable library of checked findings is cheaper, testable, and shows teachers where every tip comes from.

## How it works

1. **Library** (`src/lib/pedagogy/research-library.ts`): 35 findings from 23 published studies on attention, curiosity, motivation, explaining, practice, memory and feedback. Each has the finding and a classroom use in our own words, who was studied, and an **exact quote from the paper's published abstract** as evidence.
2. **Check** (`npm run research:check`): fetches every abstract again by DOI (OpenAlex, then Semantic Scholar) and fails if any quote is missing. Abstracts are not stored in the repo. Last run: 35/35 quotes found.
3. **Lookup** (`src/lib/pedagogy/research-search.ts`): for each request, the local multilingual embedding model (the same one the textbook search uses, so Hindi and Hinglish work) ranks the findings against the request and its type. The best curiosity and attention findings are always included (every kit has a hook), then the closest others, one per study, five in all.
4. **Use**: the findings go to Gemini with the request. It builds the hook, the lines to say and the attention resets on them, applies at least three, and lists their ids. Ids that were not given are removed. Findings are never cited as textbook sources, and the prompt tells Gemini they are guidance, mostly from college students, not facts about Indian classrooms.
5. **Show**: the "Hook the class" tab ends with **The research behind this**: each finding, who was studied, the quote, and a link to the paper.

Examples of what the lookup offers: a mnemonic request gets the research on mnemonics wearing off and on testing; exam questions get testing, exam anxiety and spacing; a numerical gets worked examples and cognitive load.

## Limits

- Findings come from abstracts, so they are the papers' headline results. Nuances in the full text are not captured.
- Most studies are with college students or adults in the USA or Europe; only Chi et al. (Class 8), Blackwell et al. (Class 7) and Hulleman & Harackiewicz (high school) studied school students.
- The library is a selection of well-known studies, not a systematic review.
- Teaching quality is measured by teachers, through the "Rate this kit" checklist (`npm run eval:ratings`).

## Findings

| Id | Area | Finding (our words) | Who was studied | Study |
|---|---|---|---|---|
| `risko-mind-wandering-rises` | attention | The longer a lecture runs, the more students' minds wander, and the less of the lecture they remember. | University students watching a recorded lecture | [Risko et al. (2012)](https://doi.org/10.1002/acp.1814) |
| `szpunar-quick-tests` | attention | Short recall questions dropped into a lecture keep students' attention on it, cut mind wandering and improve learning. | Adults watching online lectures | [Szpunar et al. (2013)](https://doi.org/10.1073/pnas.1221764110) |
| `szpunar-less-anxiety` | attention | Students who were quizzed often during lectures felt less anxious about the final test. | Adults watching online lectures | [Szpunar et al. (2013)](https://doi.org/10.1073/pnas.1221764110) |
| `bradbury-no-fixed-span` | attention | There is no good evidence for a fixed '10–15 minute attention span'; attention depends far more on the teacher than on the format. | Review of studies of attention in lectures | [Bradbury (2016)](https://doi.org/10.1152/advan.00109.2016) |
| `bradbury-teacher-matters` | attention | Differences between teachers explain more of students' attention than the teaching format does. | Review of studies of attention in lectures | [Bradbury (2016)](https://doi.org/10.1152/advan.00109.2016) |
| `sana-multitasking-peers` | attention | A student multitasking on a laptop learns less, and so do the students who can see their screen. | University students in a simulated class | [Sana et al. (2013)](https://doi.org/10.1016/j.compedu.2012.10.003) |
| `pekrun-boredom-costs` | attention | Bored students have more attention problems and put in less effort, and their later results are worse. | University students in North America and Germany | [Pekrun et al. (2010)](https://doi.org/10.1037/a0019243) |
| `pekrun-control-value` | motivation | Students are less bored when they feel able to succeed at the work and see value in it. | University students in North America and Germany | [Pekrun et al. (2010)](https://doi.org/10.1037/a0019243) |
| `sana-laptop-multitasking` | attention | Students who multitask on a laptop during a lecture score lower on a test of it. | University students in a simulated class | [Sana et al. (2013)](https://doi.org/10.1016/j.compedu.2012.10.003) |
| `loewenstein-knowledge-gap` | curiosity | Curiosity comes from noticing a gap between what you know and what you want to know. | Review of curiosity research | [Loewenstein (1994)](https://doi.org/10.1037/0033-2909.116.1.75) |
| `kang-curiosity-recall` | curiosity | The more curious people were about a question, the better they remembered surprising answers 1–2 weeks later. | Adults answering trivia questions | [Kang et al. (2009)](https://doi.org/10.1111/j.1467-9280.2009.02402.x) |
| `gruber-curiosity-incidental` | curiosity | When people are curious they remember the answer better, and also other material they meet in that state. | Adults in a memory experiment | [Gruber et al. (2014)](https://doi.org/10.1016/j.neuron.2014.08.060) |
| `harp-seductive-details` | curiosity | Interesting but irrelevant details make students remember fewer of the main ideas. | Students reading science passages | [Harp & Mayer (1998)](https://doi.org/10.1037/0022-0663.90.3.414) |
| `harp-details-first-worse` | curiosity | Irrelevant interesting details did the most harm when they came at the start. | Students reading science passages | [Harp & Mayer (1998)](https://doi.org/10.1037/0022-0663.90.3.414) |
| `hulleman-relevance` | motivation | Asking students to connect science to their own lives raised their interest and grades, especially for students who expected to do poorly. | High school science students (randomised field experiment) | [Hulleman & Harackiewicz (2009)](https://doi.org/10.1126/science.1177067) |
| `ryan-three-needs` | motivation | Students are more self-motivated when they feel competent, have some choice, and feel connected to others. | Review of self-determination theory research | [Ryan & Deci (2000)](https://doi.org/10.1037/0003-066x.55.1.68) |
| `blackwell-growth-belief` | motivation | Students who believe ability can grow improved their maths grades over two years; those who saw it as fixed did not. | Class 7 students (USA) | [Blackwell et al. (2007)](https://doi.org/10.1111/j.1467-8624.2007.00995.x) |
| `blackwell-growth-teaching` | motivation | Teaching students that the brain grows with effort improved their motivation in class. | Class 7 students (USA) | [Blackwell et al. (2007)](https://doi.org/10.1111/j.1467-8624.2007.00995.x) |
| `deslauriers-feels-harder` | motivation | Students in active classes learned more but felt they had learned less, because the effort felt like struggle. | College physics students (randomised) | [Deslauriers et al. (2019)](https://doi.org/10.1073/pnas.1821936116) |
| `freeman-active-learning` | explaining | Across 225 studies, students in active-learning classes scored higher on exams than in lecture-only classes. | Meta-analysis of undergraduate science, engineering and maths courses | [Freeman et al. (2014)](https://doi.org/10.1073/pnas.1319030111) |
| `freeman-failure` | explaining | Students in lecture-only classes were 1.5 times more likely to fail than students in active-learning classes. | Meta-analysis of undergraduate science, engineering and maths courses | [Freeman et al. (2014)](https://doi.org/10.1073/pnas.1319030111) |
| `kirschner-guidance` | explaining | For students new to a topic, clear guided teaching works better than leaving them to discover it. | Review of instructional research | [Kirschner et al. (2006)](https://doi.org/10.1207/s15326985ep4102_1) |
| `kirschner-prior-knowledge` | explaining | Students only stop needing step-by-step guidance once they already know a lot about the topic. | Review of instructional research | [Kirschner et al. (2006)](https://doi.org/10.1207/s15326985ep4102_1) |
| `sweller-problem-solving-load` | explaining | Solving unfamiliar problems uses up so much mental capacity that little is left for learning how they work. | Experiments on problem solving | [Sweller (1988)](https://doi.org/10.1207/s15516709cog1202_4) |
| `mayer-limited-channels` | explaining | Students take in pictures and words through separate channels, and each can only handle a little at a time. | Research on multimedia learning | [Mayer & Moreno (2003)](https://doi.org/10.1207/s15326985ep3801_6) |
| `atkinson-examples-with-practice` | explaining | Worked examples work best right next to a matching practice problem. | Review of worked-examples research | [Atkinson et al. (2000)](https://doi.org/10.3102/00346543070002181) |
| `atkinson-several-examples` | explaining | Use several worked examples for each type of problem, in different formats. | Review of worked-examples research | [Atkinson et al. (2000)](https://doi.org/10.3102/00346543070002181) |
| `chi-self-explanation` | explaining | School students who were asked to explain each line to themselves understood the topic better than those who read it twice. | Class 8 students learning the circulatory system | [Chi et al. (1994)](https://doi.org/10.1207/s15516709cog1803_3) |
| `roediger-testing-effect` | memory | Taking a recall test helps students remember far longer than studying the material again. | University students studying prose passages | [Roediger & Karpicke (2006)](https://doi.org/10.1111/j.1467-9280.2006.01693.x) |
| `roediger-false-confidence` | memory | Rereading makes students more confident, even though it helps them remember less than testing. | University students studying prose passages | [Roediger & Karpicke (2006)](https://doi.org/10.1111/j.1467-9280.2006.01693.x) |
| `dunlosky-best-techniques` | practice | Of ten study techniques, practice testing and spacing study over time were rated the most useful. | Review of research on 10 study techniques | [Dunlosky et al. (2013)](https://doi.org/10.1177/1529100612453266) |
| `dunlosky-weak-techniques` | practice | Highlighting, rereading and summarising were rated low in usefulness. | Review of research on 10 study techniques | [Dunlosky et al. (2013)](https://doi.org/10.1177/1529100612453266) |
| `dunlosky-mnemonic-limits` | memory | Keyword mnemonics help for some material and only for a short time. | Review of research on 10 study techniques | [Dunlosky et al. (2013)](https://doi.org/10.1177/1529100612453266) |
| `cepeda-spacing` | practice | The longer you want students to remember something, the longer the gaps between practice sessions should be. | Meta-analysis of 317 experiments | [Cepeda et al. (2006)](https://doi.org/10.1037/0033-2909.132.3.354) |
| `hattie-feedback` | feedback | Feedback is one of the strongest influences on learning, but it can help or harm depending on how it is given. | Review of feedback research | [Hattie & Timperley (2007)](https://doi.org/10.3102/003465430298487) |

## Studies

- Atkinson, R. K., Derry, S. J., Renkl, A., & Wortham, D. (2000). Learning from Examples: Instructional Principles from the Worked Examples Research. Review of Educational Research, 70(2), 181–214. https://doi.org/10.3102/00346543070002181
- Blackwell, L. S., Trzesniewski, K. H., & Dweck, C. S. (2007). Implicit Theories of Intelligence Predict Achievement Across an Adolescent Transition: A Longitudinal Study and an Intervention. Child Development, 78(1), 246–263. https://doi.org/10.1111/j.1467-8624.2007.00995.x
- Bradbury, N. A. (2016). Attention span during lectures: 8 seconds, 10 minutes, or more? Advances in Physiology Education, 40(4), 509–513. https://doi.org/10.1152/advan.00109.2016
- Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. Psychological Bulletin, 132(3), 354–380. https://doi.org/10.1037/0033-2909.132.3.354
- Chi, M. T. H., De Leeuw, N., Chiu, M., & Lavancher, C. (1994). Eliciting Self‐Explanations Improves Understanding. Cognitive Science, 18(3), 439–477. https://doi.org/10.1207/s15516709cog1803_3
- Deslauriers, L., McCarty, L. S., Miller, K., Callaghan, K., & Kestin, G. (2019). Measuring actual learning versus feeling of learning in response to being actively engaged in the classroom. Proceedings of the National Academy of Sciences, 116(39), 19251–19257. https://doi.org/10.1073/pnas.1821936116
- Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving Students’ Learning With Effective Learning Techniques: Promising Directions From Cognitive and Educational Psychology. Psychological Science in the Public Interest, 14(1), 4–58. https://doi.org/10.1177/1529100612453266
- Freeman, S., Eddy, S. L., McDonough, M., Smith, M. K., Okoroafor, N., Jordt, H., & Wenderoth, M. P. (2014). Active learning increases student performance in science, engineering, and mathematics. Proceedings of the National Academy of Sciences, 111(23), 8410–8415. https://doi.org/10.1073/pnas.1319030111
- Gruber, M. J., Gelman, B. D., & Ranganath, C. (2014). States of Curiosity Modulate Hippocampus-Dependent Learning via the Dopaminergic Circuit. Neuron, 84(2), 486–496. https://doi.org/10.1016/j.neuron.2014.08.060
- Harp, S. F., & Mayer, R. E. (1998). How seductive details do their damage: A theory of cognitive interest in science learning. Journal of Educational Psychology, 90(3), 414–434. https://doi.org/10.1037/0022-0663.90.3.414
- Hattie, J., & Timperley, H. (2007). The Power of Feedback. Review of Educational Research, 77(1), 81–112. https://doi.org/10.3102/003465430298487
- Hulleman, C. S., & Harackiewicz, J. M. (2009). Promoting Interest and Performance in High School Science Classes. Science, 326(5958), 1410–1412. https://doi.org/10.1126/science.1177067
- Kang, M. J., Hsu, M., Krajbich, I. M., Loewenstein, G., McClure, S. M., Wang, J. T., & Camerer, C. F. (2009). The Wick in the Candle of Learning: Epistemic Curiosity Activates Reward Circuitry and Enhances Memory. Psychological Science, 20(8), 963–973. https://doi.org/10.1111/j.1467-9280.2009.02402.x
- Kirschner, P. A., Sweller, J., & Clark, R. E. (2006). Why Minimal Guidance During Instruction Does Not Work: An Analysis of the Failure of Constructivist, Discovery, Problem-Based, Experiential, and Inquiry-Based Teaching. Educational Psychologist, 41(2), 75–86. https://doi.org/10.1207/s15326985ep4102_1
- Loewenstein, G. (1994). The psychology of curiosity: A review and reinterpretation. Psychological Bulletin, 116(1), 75–98. https://doi.org/10.1037/0033-2909.116.1.75
- Mayer, R. E., & Moreno, R. (2003). Nine Ways to Reduce Cognitive Load in Multimedia Learning. Educational Psychologist, 38(1), 43–52. https://doi.org/10.1207/s15326985ep3801_6
- Pekrun, R., Goetz, T., Daniels, L. M., Stupnisky, R. H., & Perry, R. P. (2010). Boredom in achievement settings: Exploring control–value antecedents and performance outcomes of a neglected emotion. Journal of Educational Psychology, 102(3), 531–549. https://doi.org/10.1037/a0019243
- Risko, E. F., Anderson, N., Sarwal, A., Engelhardt, M., & Kingstone, A. (2012). Everyday Attention: Variation in Mind Wandering and Memory in a Lecture. Applied Cognitive Psychology, 26(2), 234–242. https://doi.org/10.1002/acp.1814
- Roediger, H. L., & Karpicke, J. D. (2006). Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention. Psychological Science, 17(3), 249–255. https://doi.org/10.1111/j.1467-9280.2006.01693.x
- Ryan, R. M., & Deci, E. L. (2000). Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being. American Psychologist, 55(1), 68–78. https://doi.org/10.1037/0003-066x.55.1.68
- Sana, F., Weston, T., & Cepeda, N. J. (2013). Laptop multitasking hinders classroom learning for both users and nearby peers. Computers & Education, 62, 24–31. https://doi.org/10.1016/j.compedu.2012.10.003
- Sweller, J. (1988). Cognitive Load During Problem Solving: Effects on Learning. Cognitive Science, 12(2), 257–285. https://doi.org/10.1207/s15516709cog1202_4
- Szpunar, K. K., Khan, N. Y., & Schacter, D. L. (2013). Interpolated memory tests reduce mind wandering and improve learning of online lectures. Proceedings of the National Academy of Sciences, 110(16), 6313–6317. https://doi.org/10.1073/pnas.1221764110
