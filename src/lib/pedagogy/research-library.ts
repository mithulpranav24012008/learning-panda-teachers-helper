import type { ReferenceKey } from "./references";

/**
 * The research library: findings about how students pay attention, stay motivated and remember,
 * each taken from a published study's abstract.
 *
 * - `finding` and `use` are our own words. `quote` is copied exactly from the abstract and is the evidence
 *   for the finding; `npm run research:check` fetches every abstract again and fails if a quote is missing.
 * - `who` says who was studied. Most studies are with college students; the agent is told to adapt, not
 *   to claim the result was shown in Indian Class 10 or 12 classrooms.
 * - For each request the agent is given the most relevant findings (src/lib/pedagogy/research-search.ts),
 *   uses them for the hook, attention resets and lesson plan, and cites their ids; the teacher sees the study.
 *
 * Nothing here trains a model. See docs/research-library.md.
 */

export type FindingArea = "attention" | "curiosity" | "motivation" | "explaining" | "practice" | "memory" | "feedback";

export interface Finding {
  id: string;
  ref: ReferenceKey;
  area: FindingArea;
  finding: string;
  use: string;
  who: string;
  /** Exact words from the published abstract. */
  quote: string;
}

export const FINDINGS: Finding[] = [
  // Attention and mind wandering
  {
    id: "risko-mind-wandering-rises",
    ref: "risko2012",
    area: "attention",
    finding: "The longer a lecture runs, the more students' minds wander, and the less of the lecture they remember.",
    use: "Do not talk for long stretches. Break the lesson with moments where every student has to think or answer.",
    who: "University students watching a recorded lecture",
    quote: "in a lecture mind wandering increases with time on task and memory for the lecture material decreases",
  },
  {
    id: "szpunar-quick-tests",
    ref: "szpunar2013",
    area: "attention",
    finding: "Short recall questions dropped into a lecture keep students' attention on it, cut mind wandering and improve learning.",
    use: "Every few minutes, ask everyone a quick recall question (slates, hands, partner). It brings wandering minds back.",
    who: "Adults watching online lectures",
    quote: "interpolating online lectures with memory tests can help students sustain attention to lecture content",
  },
  {
    id: "szpunar-less-anxiety",
    ref: "szpunar2013",
    area: "attention",
    finding: "Students who were quizzed often during lectures felt less anxious about the final test.",
    use: "Frame quick questions as low-stakes practice, not marks, so they lower exam fear instead of raising it.",
    who: "Adults watching online lectures",
    quote: "frequent testing was associated with reduced anxiety toward a final cumulative test",
  },
  {
    id: "bradbury-no-fixed-span",
    ref: "bradbury2016",
    area: "attention",
    finding: "There is no good evidence for a fixed '10–15 minute attention span'; attention depends far more on the teacher than on the format.",
    use: "Plan changes of activity because passive listening drifts, not because of a timer. How you teach matters most.",
    who: "Review of studies of attention in lectures",
    quote: "the available primary data do not support the concept of a 10- to 15-min attention limit",
  },
  {
    id: "bradbury-teacher-matters",
    ref: "bradbury2016",
    area: "attention",
    finding: "Differences between teachers explain more of students' attention than the teaching format does.",
    use: "Even dry content can hold attention when it is delivered with questions, stories and pace changes.",
    who: "Review of studies of attention in lectures",
    quote: "the greatest variability in student attention arises from differences between teachers and not from the teaching format itself",
  },
  {
    id: "sana-multitasking-peers",
    ref: "sana2013",
    area: "attention",
    finding: "A student multitasking on a laptop learns less, and so do the students who can see their screen.",
    use: "Keep screens and phones out of sight during explanation; one distracted student distracts the ones around them.",
    who: "University students in a simulated class",
    quote: "participants who were in direct view of a multitasking peer scored lower on a test",
  },
  {
    id: "pekrun-boredom-costs",
    ref: "pekrun2010",
    area: "attention",
    finding: "Bored students have more attention problems and put in less effort, and their later results are worse.",
    use: "Treat boredom as a learning problem, not a discipline problem: change the activity or raise the challenge.",
    who: "University students in North America and Germany",
    quote: "boredom related positively to attention problems and negatively to intrinsic motivation, effort",
  },
  {
    id: "pekrun-control-value",
    ref: "pekrun2010",
    area: "motivation",
    finding: "Students are less bored when they feel able to succeed at the work and see value in it.",
    use: "Start with something every student can do (control) and show why the topic matters to them (value).",
    who: "University students in North America and Germany",
    quote: "subjective control and value negatively predicted boredom",
  },
  {
    id: "sana-laptop-multitasking",
    ref: "sana2013",
    area: "attention",
    finding: "Students who multitask on a laptop during a lecture score lower on a test of it.",
    use: "Ask for full attention during the key explanation; save device use for activities that need it.",
    who: "University students in a simulated class",
    quote: "participants who multitasked on a laptop during a lecture scored lower on a test compared to those who did not multitask",
  },

  // Curiosity
  {
    id: "loewenstein-knowledge-gap",
    ref: "loewenstein1994",
    area: "curiosity",
    finding: "Curiosity comes from noticing a gap between what you know and what you want to know.",
    use: "Open with a question or puzzle students cannot yet answer, so they feel the gap, then close it during the lesson.",
    who: "Review of curiosity research",
    quote: "arises from the perception of a gap in knowledge or understanding",
  },
  {
    id: "kang-curiosity-recall",
    ref: "kang2009",
    area: "curiosity",
    finding: "The more curious people were about a question, the better they remembered surprising answers 1–2 weeks later.",
    use: "Let students guess before you reveal a surprising answer; curiosity plus surprise makes it stick.",
    who: "Adults answering trivia questions",
    quote: "Higher curiosity in an initial session was correlated with better recall of surprising answers 1 to 2 weeks later",
  },
  {
    id: "gruber-curiosity-incidental",
    ref: "gruber2014",
    area: "curiosity",
    finding: "When people are curious they remember the answer better, and also other material they meet in that state.",
    use: "Raise curiosity just before the key content, so the explanation that follows is learned in a curious state.",
    who: "Adults in a memory experiment",
    quote: "improved memory for information that they were curious about, and also for incidental material learned during states of high curiosity",
  },
  {
    id: "harp-seductive-details",
    ref: "harp1998",
    area: "curiosity",
    finding: "Interesting but irrelevant details make students remember fewer of the main ideas.",
    use: "Make the hook about the lesson's core idea. A fun fact that is off-topic hurts learning.",
    who: "Students reading science passages",
    quote: "recalled significantly fewer main ideas and generated significantly fewer problem-solving transfer solutions",
  },
  {
    id: "harp-details-first-worse",
    ref: "harp1998",
    area: "curiosity",
    finding: "Irrelevant interesting details did the most harm when they came at the start.",
    use: "Never open with an off-topic story: an opening shapes how students organise everything after it.",
    who: "Students reading science passages",
    quote: "presenting the seductive details at the beginning of the passage exacerbated the seductive details effect",
  },

  // Motivation
  {
    id: "hulleman-relevance",
    ref: "hulleman2009",
    area: "motivation",
    finding: "Asking students to connect science to their own lives raised their interest and grades, especially for students who expected to do poorly.",
    use: "Have students write or say how the topic shows up in their own life; it helps the weakest students most.",
    who: "High school science students (randomised field experiment)",
    quote: "increased interest in science and course grades for students with low success expectations",
  },
  {
    id: "ryan-three-needs",
    ref: "ryan2000",
    area: "motivation",
    finding: "Students are more self-motivated when they feel competent, have some choice, and feel connected to others.",
    use: "Give small choices, tasks students can succeed at, and pair or group work so they feel part of the class.",
    who: "Review of self-determination theory research",
    quote: "three innate psychological needs--competence, autonomy, and relatedness--which when satisfied yield enhanced self-motivation",
  },
  {
    id: "blackwell-growth-belief",
    ref: "blackwell2007",
    area: "motivation",
    finding: "Students who believe ability can grow improved their maths grades over two years; those who saw it as fixed did not.",
    use: "Praise effort and strategy, and say plainly that being good at this subject is learned, not born.",
    who: "Class 7 students (USA)",
    quote: "the belief that intelligence is malleable (incremental theory) predicted an upward trajectory in grades",
  },
  {
    id: "blackwell-growth-teaching",
    ref: "blackwell2007",
    area: "motivation",
    finding: "Teaching students that the brain grows with effort improved their motivation in class.",
    use: "When students say 'I can't do this', tell them they can't do it yet, and show what practice will change.",
    who: "Class 7 students (USA)",
    quote: "an intervention teaching an incremental theory to 7th graders (N=48) promoted positive change in classroom motivation",
  },
  {
    id: "deslauriers-feels-harder",
    ref: "deslauriers2019",
    area: "motivation",
    finding: "Students in active classes learned more but felt they had learned less, because the effort felt like struggle.",
    use: "Tell students that the effort of thinking it through is what learning feels like, so they don't give up on it.",
    who: "College physics students (randomised)",
    quote: "Students in active classrooms learned more (as would be expected based on prior research), but their perception of learning, while positive, was lower",
  },

  // Explaining
  {
    id: "freeman-active-learning",
    ref: "freeman2014",
    area: "explaining",
    finding: "Across 225 studies, students in active-learning classes scored higher on exams than in lecture-only classes.",
    use: "Replace some telling with doing: predict, discuss, solve, explain to a partner.",
    who: "Meta-analysis of undergraduate science, engineering and maths courses",
    quote: "student performance on examinations and concept inventories increased by 0.47 SDs under active learning",
  },
  {
    id: "freeman-failure",
    ref: "freeman2014",
    area: "explaining",
    finding: "Students in lecture-only classes were 1.5 times more likely to fail than students in active-learning classes.",
    use: "Active moments help weaker students most; don't save them for the end of the lesson.",
    who: "Meta-analysis of undergraduate science, engineering and maths courses",
    quote: "students in classes with traditional lecturing were 1.5 times more likely to fail",
  },
  {
    id: "kirschner-guidance",
    ref: "kirschner2006",
    area: "explaining",
    finding: "For students new to a topic, clear guided teaching works better than leaving them to discover it.",
    use: "Explain and model first, then let students try. Discovery works better once they know the basics.",
    who: "Review of instructional research",
    quote: "minimally guided instruction is less effective and less efficient than instructional approaches that place a strong emphasis on guidance",
  },
  {
    id: "kirschner-prior-knowledge",
    ref: "kirschner2006",
    area: "explaining",
    finding: "Students only stop needing step-by-step guidance once they already know a lot about the topic.",
    use: "Give quick students open challenges; give beginners full worked steps.",
    who: "Review of instructional research",
    quote: "The advantage of guidance begins to recede only when learners have sufficiently high prior knowledge",
  },
  {
    id: "sweller-problem-solving-load",
    ref: "sweller1988",
    area: "explaining",
    finding: "Solving unfamiliar problems uses up so much mental capacity that little is left for learning how they work.",
    use: "Show a worked solution before asking students to solve one alone.",
    who: "Experiments on problem solving",
    quote: "requires a relatively large amount of cognitive processing capacity which is consequently unavailable for schema acquisition",
  },
  {
    id: "mayer-limited-channels",
    ref: "mayer2003",
    area: "explaining",
    finding: "Students take in pictures and words through separate channels, and each can only handle a little at a time.",
    use: "Draw while you talk instead of reading text aloud; don't put a full board and a long explanation on top of each other.",
    who: "Research on multimedia learning",
    quote: "each channel is limited in the amount of material that can be processed at one time",
  },
  {
    id: "atkinson-examples-with-practice",
    ref: "atkinson2000",
    area: "explaining",
    finding: "Worked examples work best right next to a matching practice problem.",
    use: "After each worked example, give students a similar problem to try straight away.",
    who: "Review of worked-examples research",
    quote: "examples should be presented in close proximity to matched practice problems",
  },
  {
    id: "atkinson-several-examples",
    ref: "atkinson2000",
    area: "explaining",
    finding: "Use several worked examples for each type of problem, in different formats.",
    use: "Show two or three examples of the same idea that look different on the surface.",
    who: "Review of worked-examples research",
    quote: "effective instruction employs multiple examples for each conceptual problem type",
  },
  {
    id: "chi-self-explanation",
    ref: "chi1994",
    area: "explaining",
    finding: "School students who were asked to explain each line to themselves understood the topic better than those who read it twice.",
    use: "Pause and ask students to explain the last step in their own words, to themselves or a partner.",
    who: "Class 8 students learning the circulatory system",
    quote: "The prompted group had a greater gain from the pretest to the posttest",
  },

  // Practice and memory
  {
    id: "roediger-testing-effect",
    ref: "roediger2006",
    area: "memory",
    finding: "Taking a recall test helps students remember far longer than studying the material again.",
    use: "End with students recalling from memory (exit ticket, quick quiz) instead of rereading notes.",
    who: "University students studying prose passages",
    quote: "on the delayed tests, prior testing produced substantially greater retention than studying",
  },
  {
    id: "roediger-false-confidence",
    ref: "roediger2006",
    area: "memory",
    finding: "Rereading makes students more confident, even though it helps them remember less than testing.",
    use: "Warn students that feeling sure after rereading is misleading; self-testing shows what they really know.",
    who: "University students studying prose passages",
    quote: "repeated studying increased students' confidence in their ability to remember the material",
  },
  {
    id: "dunlosky-best-techniques",
    ref: "dunlosky2013",
    area: "practice",
    finding: "Of ten study techniques, practice testing and spacing study over time were rated the most useful.",
    use: "Set homework that makes students recall, and come back to the topic in later lessons.",
    who: "Review of research on 10 study techniques",
    quote: "Practice testing and distributed practice received high utility assessments",
  },
  {
    id: "dunlosky-weak-techniques",
    ref: "dunlosky2013",
    area: "practice",
    finding: "Highlighting, rereading and summarising were rated low in usefulness.",
    use: "Don't rely on 'read it again and underline'; replace it with recall questions.",
    who: "Review of research on 10 study techniques",
    quote: "Five techniques received a low utility assessment: summarization, highlighting, the keyword mnemonic, imagery use for text learning, and rereading",
  },
  {
    id: "dunlosky-mnemonic-limits",
    ref: "dunlosky2013",
    area: "memory",
    finding: "Keyword mnemonics help for some material and only for a short time.",
    use: "Use a mnemonic to get a list started, then follow up with recall practice so it lasts.",
    who: "Review of research on 10 study techniques",
    quote: "it appears to benefit students for a limited number of materials and for short retention intervals",
  },
  {
    id: "cepeda-spacing",
    ref: "cepeda2006",
    area: "practice",
    finding: "The longer you want students to remember something, the longer the gaps between practice sessions should be.",
    use: "Revisit the topic after a few days and again after a few weeks, not only right after teaching it.",
    who: "Meta-analysis of 317 experiments",
    quote: "the ISI producing maximal retention increased as retention interval increased",
  },

  // Feedback
  {
    id: "hattie-feedback",
    ref: "hattie2007",
    area: "feedback",
    finding: "Feedback is one of the strongest influences on learning, but it can help or harm depending on how it is given.",
    use: "Tell students what is right, what to fix and how, during the lesson, not only marks at the end.",
    who: "Review of feedback research",
    quote: "Feedback is one of the most powerful influences on learning and achievement, but this impact can be either positive or negative",
  },
];

export function findingById(id: string | undefined): Finding | undefined {
  return id ? FINDINGS.find((f) => f.id === id) : undefined;
}

/** Text used to match a finding to a teacher's request. */
export function findingText(f: Finding): string {
  return `${f.area}. ${f.finding} ${f.use}`;
}
