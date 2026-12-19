/**
 * Every research reference the app uses. Generated from each work's Crossref record (articles, by DOI) or
 * Open Library record (books, by ISBN) on 19 Dec 2026, so authors, year, title, journal, volume and pages
 * match the published record. See docs/reference-check.md. Kept free of server code so the browser can import it.
 */

export interface Reference {
  short: string;
  full: string;
  /** DOI or ISBN link to the record the citation was checked against. */
  url: string;
}

export const REFERENCES = {
  shipstone1984: {
    short: "Shipstone (1984)",
    full: "Shipstone, D. M. (1984). A study of children's understanding of electricity in simple DC circuits. European Journal of Science Education, 6(2), 185–198.",
    url: "https://doi.org/10.1080/0140528840060208",
  },
  mcdermott1992: {
    short: "McDermott & Shaffer (1992)",
    full: "McDermott, L. C., & Shaffer, P. S. (1992). Research as a guide for curriculum development: An example from introductory electricity. Part I: Investigation of student understanding. American Journal of Physics, 60(11), 994–1003.",
    url: "https://doi.org/10.1119/1.17003",
  },
  goldberg1986: {
    short: "Goldberg & McDermott (1986)",
    full: "Goldberg, F. M., & McDermott, L. C. (1986). Student difficulties in understanding image formation by a plane mirror. The Physics Teacher, 24(8), 472–481.",
    url: "https://doi.org/10.1119/1.2342096",
  },
  goldberg1987: {
    short: "Goldberg & McDermott (1987)",
    full: "Goldberg, F. M., & McDermott, L. C. (1987). An investigation of student understanding of the real image formed by a converging lens or concave mirror. American Journal of Physics, 55(2), 108–119.",
    url: "https://doi.org/10.1119/1.15254",
  },
  bishop1990: {
    short: "Bishop & Anderson (1990)",
    full: "Bishop, B. A., & Anderson, C. W. (1990). Student conceptions of natural selection and its role in evolution. Journal of Research in Science Teaching, 27(5), 415–427.",
    url: "https://doi.org/10.1002/tea.3660270503",
  },
  bradbury2016: {
    short: "Bradbury (2016)",
    full: "Bradbury, N. A. (2016). Attention span during lectures: 8 seconds, 10 minutes, or more? Advances in Physiology Education, 40(4), 509–513.",
    url: "https://doi.org/10.1152/advan.00109.2016",
  },
  freeman2014: {
    short: "Freeman et al. (2014)",
    full: "Freeman, S., Eddy, S. L., McDonough, M., Smith, M. K., Okoroafor, N., Jordt, H., & Wenderoth, M. P. (2014). Active learning increases student performance in science, engineering, and mathematics. Proceedings of the National Academy of Sciences, 111(23), 8410–8415.",
    url: "https://doi.org/10.1073/pnas.1319030111",
  },
  gruber2014: {
    short: "Gruber et al. (2014)",
    full: "Gruber, M. J., Gelman, B. D., & Ranganath, C. (2014). States of Curiosity Modulate Hippocampus-Dependent Learning via the Dopaminergic Circuit. Neuron, 84(2), 486–496.",
    url: "https://doi.org/10.1016/j.neuron.2014.08.060",
  },
  harp1998: {
    short: "Harp & Mayer (1998)",
    full: "Harp, S. F., & Mayer, R. E. (1998). How seductive details do their damage: A theory of cognitive interest in science learning. Journal of Educational Psychology, 90(3), 414–434.",
    url: "https://doi.org/10.1037/0022-0663.90.3.414",
  },
  hulleman2009: {
    short: "Hulleman & Harackiewicz (2009)",
    full: "Hulleman, C. S., & Harackiewicz, J. M. (2009). Promoting Interest and Performance in High School Science Classes. Science, 326(5958), 1410–1412.",
    url: "https://doi.org/10.1126/science.1177067",
  },
  loewenstein1994: {
    short: "Loewenstein (1994)",
    full: "Loewenstein, G. (1994). The psychology of curiosity: A review and reinterpretation. Psychological Bulletin, 116(1), 75–98.",
    url: "https://doi.org/10.1037/0033-2909.116.1.75",
  },
  risko2012: {
    short: "Risko et al. (2012)",
    full: "Risko, E. F., Anderson, N., Sarwal, A., Engelhardt, M., & Kingstone, A. (2012). Everyday Attention: Variation in Mind Wandering and Memory in a Lecture. Applied Cognitive Psychology, 26(2), 234–242.",
    url: "https://doi.org/10.1002/acp.1814",
  },
  sweller1988: {
    short: "Sweller (1988)",
    full: "Sweller, J. (1988). Cognitive Load During Problem Solving: Effects on Learning. Cognitive Science, 12(2), 257–285.",
    url: "https://doi.org/10.1207/s15516709cog1202_4",
  },
  szpunar2013: {
    short: "Szpunar et al. (2013)",
    full: "Szpunar, K. K., Khan, N. Y., & Schacter, D. L. (2013). Interpolated memory tests reduce mind wandering and improve learning of online lectures. Proceedings of the National Academy of Sciences, 110(16), 6313–6317.",
    url: "https://doi.org/10.1073/pnas.1221764110",
  },
  roediger2006: {
    short: "Roediger & Karpicke (2006)",
    full: "Roediger, H. L., & Karpicke, J. D. (2006). Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention. Psychological Science, 17(3), 249–255.",
    url: "https://doi.org/10.1111/j.1467-9280.2006.01693.x",
  },
  dunlosky2013: {
    short: "Dunlosky et al. (2013)",
    full: "Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving Students’ Learning With Effective Learning Techniques: Promising Directions From Cognitive and Educational Psychology. Psychological Science in the Public Interest, 14(1), 4–58.",
    url: "https://doi.org/10.1177/1529100612453266",
  },
  cepeda2006: {
    short: "Cepeda et al. (2006)",
    full: "Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. Psychological Bulletin, 132(3), 354–380.",
    url: "https://doi.org/10.1037/0033-2909.132.3.354",
  },
  kirschner2006: {
    short: "Kirschner et al. (2006)",
    full: "Kirschner, P. A., Sweller, J., & Clark, R. E. (2006). Why Minimal Guidance During Instruction Does Not Work: An Analysis of the Failure of Constructivist, Discovery, Problem-Based, Experiential, and Inquiry-Based Teaching. Educational Psychologist, 41(2), 75–86.",
    url: "https://doi.org/10.1207/s15326985ep4102_1",
  },
  chi1994: {
    short: "Chi et al. (1994)",
    full: "Chi, M. T. H., De Leeuw, N., Chiu, M., & Lavancher, C. (1994). Eliciting Self‐Explanations Improves Understanding. Cognitive Science, 18(3), 439–477.",
    url: "https://doi.org/10.1207/s15516709cog1803_3",
  },
  pekrun2010: {
    short: "Pekrun et al. (2010)",
    full: "Pekrun, R., Goetz, T., Daniels, L. M., Stupnisky, R. H., & Perry, R. P. (2010). Boredom in achievement settings: Exploring control–value antecedents and performance outcomes of a neglected emotion. Journal of Educational Psychology, 102(3), 531–549.",
    url: "https://doi.org/10.1037/a0019243",
  },
  sana2013: {
    short: "Sana et al. (2013)",
    full: "Sana, F., Weston, T., & Cepeda, N. J. (2013). Laptop multitasking hinders classroom learning for both users and nearby peers. Computers & Education, 62, 24–31.",
    url: "https://doi.org/10.1016/j.compedu.2012.10.003",
  },
  hattie2007: {
    short: "Hattie & Timperley (2007)",
    full: "Hattie, J., & Timperley, H. (2007). The Power of Feedback. Review of Educational Research, 77(1), 81–112.",
    url: "https://doi.org/10.3102/003465430298487",
  },
  blackwell2007: {
    short: "Blackwell et al. (2007)",
    full: "Blackwell, L. S., Trzesniewski, K. H., & Dweck, C. S. (2007). Implicit Theories of Intelligence Predict Achievement Across an Adolescent Transition: A Longitudinal Study and an Intervention. Child Development, 78(1), 246–263.",
    url: "https://doi.org/10.1111/j.1467-8624.2007.00995.x",
  },
  atkinson2000: {
    short: "Atkinson et al. (2000)",
    full: "Atkinson, R. K., Derry, S. J., Renkl, A., & Wortham, D. (2000). Learning from Examples: Instructional Principles from the Worked Examples Research. Review of Educational Research, 70(2), 181–214.",
    url: "https://doi.org/10.3102/00346543070002181",
  },
  deslauriers2019: {
    short: "Deslauriers et al. (2019)",
    full: "Deslauriers, L., McCarty, L. S., Miller, K., Callaghan, K., & Kestin, G. (2019). Measuring actual learning versus feeling of learning in response to being actively engaged in the classroom. Proceedings of the National Academy of Sciences, 116(39), 19251–19257.",
    url: "https://doi.org/10.1073/pnas.1821936116",
  },
  mayer2003: {
    short: "Mayer & Moreno (2003)",
    full: "Mayer, R. E., & Moreno, R. (2003). Nine Ways to Reduce Cognitive Load in Multimedia Learning. Educational Psychologist, 38(1), 43–52.",
    url: "https://doi.org/10.1207/s15326985ep3801_6",
  },
  ryan2000: {
    short: "Ryan & Deci (2000)",
    full: "Ryan, R. M., & Deci, E. L. (2000). Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being. American Psychologist, 55(1), 68–78.",
    url: "https://doi.org/10.1037/0003-066x.55.1.68",
  },
  kang2009: {
    short: "Kang et al. (2009)",
    full: "Kang, M. J., Hsu, M., Krajbich, I. M., Loewenstein, G., McClure, S. M., Wang, J. T., & Camerer, C. F. (2009). The Wick in the Candle of Learning: Epistemic Curiosity Activates Reward Circuitry and Enhances Memory. Psychological Science, 20(8), 963–973.",
    url: "https://doi.org/10.1111/j.1467-9280.2009.02402.x",
  },
  driver1994: {
    short: "Driver et al. (1994)",
    full: "Driver, R., Squires, A., Rushworth, P., & Wood-Robinson, V. (1994). Making Sense of Secondary Science: Research into Children's Ideas. Routledge. ISBN 0-415-09765-7.",
    url: "https://openlibrary.org/isbn/0415097657",
  },
  guesne1985: {
    short: "Guesne (1985)",
    full: "Guesne, E. (1985). Light. In R. Driver, E. Guesne & A. Tiberghien (Eds.), Children's Ideas in Science. Open University Press. ISBN 0-335-15040-3.",
    url: "https://openlibrary.org/isbn/0335150403",
  },
} satisfies Record<string, Reference>;

export type ReferenceKey = keyof typeof REFERENCES;
