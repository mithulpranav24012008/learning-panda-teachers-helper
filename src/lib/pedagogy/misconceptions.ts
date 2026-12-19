/**
 * Student misconceptions reported in science-education research, keyed to NCERT chapters.
 *
 * Each entry is written in our own words and mapped by Team Render Nest to the English-medium NCERT
 * chapter it belongs to (Hindi-medium editions are matched through their pair book). Every citation was
 * checked against its published record; `check` says how far the finding itself was checked (see
 * FindingCheck and docs/reference-check.md). The agent is given the entries for the chapters it
 * retrieved and told to prefer them over misconceptions it would otherwise guess. The correction a kit
 * gives must still be grounded in the textbook pages, like any other fact.
 *
 * To add one: give it a stable id, the chapters, the misconception, the note, a reference you have
 * checked against its DOI or ISBN record, and `check: "abstract"` only if the abstract states the finding.
 */

export interface Reference {
  short: string;
  full: string;
  /** DOI or ISBN link, from the record the citation was checked against. */
  url: string;
}

/**
 * Every reference below was checked on 19 Dec 2026 against its published record (Crossref / DOI for
 * articles, Open Library by ISBN for books): authors, year, title, journal, volume and pages.
 * See docs/reference-check.md.
 */
export const REFERENCES = {
  driver1994: {
    short: "Driver et al. (1994)",
    full: "Driver, R., Squires, A., Rushworth, P., & Wood-Robinson, V. (1994). Making Sense of Secondary Science: Research into Children's Ideas. Routledge. ISBN 0-415-09765-7.",
    url: "https://openlibrary.org/isbn/0415097657",
  },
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
  guesne1985: {
    short: "Guesne (1985)",
    full: "Guesne, E. (1985). Light. In R. Driver, E. Guesne & A. Tiberghien (Eds.), Children's Ideas in Science. Open University Press. ISBN 0-335-15040-3.",
    url: "https://openlibrary.org/isbn/0335150403",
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
} satisfies Record<string, Reference>;

export type ReferenceKey = keyof typeof REFERENCES;

/**
 * How far the finding itself was checked (the citation is always checked):
 * - "abstract": the finding is stated in the paper's published abstract.
 * - "topic": the cited work is a study of students' ideas on exactly this topic, but the specific
 *   finding could not be checked against its text (book, or no abstract available). Treat as well known
 *   but unconfirmed until someone reads the full text.
 */
export type FindingCheck = "abstract" | "topic";

export interface ResearchMisconception {
  id: string;
  check: FindingCheck;
  /** English-medium NCERT chapters, "book_code:chapter". */
  chapters: string[];
  wrong: string;
  /** Why students think it, and what helps, from the research. */
  note: string;
  refs: ReferenceKey[];
}

export const MISCONCEPTIONS: ResearchMisconception[] = [
  {
    id: "elec-current-used-up",
    check: "topic",
    chapters: ["jesc1:11", "leph1:3"],
    wrong: "Current is used up by a bulb, so less current comes back to the cell than leaves it.",
    note: "Students treat current as the thing that is consumed. Measuring current with an ammeter on both sides of a bulb, and separating 'current' from 'energy', helps.",
    refs: ["shipstone1984", "mcdermott1992"],
  },
  {
    id: "elec-sequential",
    check: "topic",
    chapters: ["jesc1:11", "leph1:3"],
    wrong: "In a series circuit the bulb nearest the cell gets the current first, so it glows brighter, and a change affects only the parts 'after' it.",
    note: "Sequential reasoning: students follow the current around the loop step by step. Show that identical bulbs in series glow equally and that the whole circuit responds at once.",
    refs: ["shipstone1984"],
  },
  {
    id: "elec-constant-current-battery",
    check: "topic",
    chapters: ["jesc1:11", "leph1:3"],
    wrong: "A cell always gives out the same current, whatever it is connected to.",
    note: "Students see the battery as a source of a fixed amount of current. The cell maintains a potential difference; the current depends on the resistance of the circuit.",
    refs: ["mcdermott1992"],
  },
  {
    id: "elec-parallel-more-resistance",
    check: "topic",
    chapters: ["jesc1:11", "leph1:3"],
    wrong: "Adding another resistor in parallel increases the total resistance, because there are more resistors.",
    note: "Students count resistors instead of paths. Adding a parallel path gives the current another route, so total resistance falls and the cell's current rises.",
    refs: ["mcdermott1992"],
  },
  {
    id: "light-vision-from-eye",
    check: "topic",
    chapters: ["jesc1:9", "jesc1:10", "leph2:1"],
    wrong: "We see an object because something goes out from our eyes to it, or simply because it is lit up, without light reaching our eyes.",
    note: "Many students do not connect seeing with light entering the eye. Ray diagrams that always end at the eye, and a dark-room discussion, help.",
    refs: ["guesne1985", "driver1994"],
  },
  {
    id: "light-image-on-mirror",
    check: "topic",
    chapters: ["jesc1:9", "leph2:1"],
    wrong: "The image in a plane mirror is on the surface of the mirror, and you can see more of yourself by stepping back.",
    note: "Students place the image on the glass. The image is as far behind the mirror as the object is in front; locating it with parallax or ray diagrams helps.",
    refs: ["goldberg1986"],
  },
  {
    id: "light-half-lens-half-image",
    check: "topic",
    chapters: ["jesc1:9", "leph2:1"],
    wrong: "If half of a convex lens is covered, only half of the image is formed.",
    note: "Students think each part of the lens forms one part of the image. Every part of the lens forms the whole image; covering half makes it dimmer, not half missing. Try it with a lens and a candle.",
    refs: ["goldberg1987"],
  },
  {
    id: "plant-food-from-soil",
    check: "topic",
    chapters: ["jesc1:5"],
    wrong: "Plants get their food from the soil through their roots.",
    note: "One of the most widely reported ideas in biology. Plants make their own food by photosynthesis; the soil gives water and minerals.",
    refs: ["driver1994"],
  },
  {
    id: "plant-no-respiration",
    check: "topic",
    chapters: ["jesc1:5"],
    wrong: "Plants photosynthesise instead of respiring, or they respire only at night.",
    note: "Students see photosynthesis as the plant's version of breathing. Plants respire all the time, day and night; in daylight photosynthesis is usually faster.",
    refs: ["driver1994"],
  },
  {
    id: "eco-energy-recycled",
    check: "topic",
    chapters: ["jesc1:13", "lebo1:12"],
    wrong: "Energy is recycled in an ecosystem, just like matter.",
    note: "Students mix up the flow of energy with the cycling of matter. Energy flows one way through a food chain and is lost as heat at each level; matter is recycled by decomposers.",
    refs: ["driver1994"],
  },
  {
    id: "chem-mass-lost-burning",
    check: "topic",
    chapters: ["jesc1:1"],
    wrong: "When something burns or a gas is given off, matter is destroyed, so the total mass goes down.",
    note: "Students do not count gases as matter with mass. In a chemical reaction atoms are rearranged, not destroyed; in a closed container the total mass stays the same.",
    refs: ["driver1994"],
  },

  {
    id: "evo-need-drives-change",
    check: "abstract",
    chapters: ["jesc1:8", "lebo1:6"],
    wrong: "Organisms change because they need to, so the new trait appears when the environment demands it.",
    note: "In Bishop & Anderson's study most students (college biology students) explained change as a response to need and gave no role to variation within a population. Variation already exists; individuals with useful variations survive and reproduce more.",
    refs: ["bishop1990"],
  },
  {
    id: "evo-whole-population-changes",
    check: "abstract",
    chapters: ["jesc1:8", "lebo1:6"],
    wrong: "During evolution every member of a population changes gradually, all together.",
    note: "Bishop & Anderson found students saw traits changing gradually in all members of a population. In fact individuals differ; those with useful variations leave more offspring, so the share of the population with the trait grows over generations.",
    refs: ["bishop1990"],
  },

];

/** The chapters a set of search hits belongs to, as English-medium "book_code:chapter" keys. */
export function chapterKeys(hits: { book_code: string; pair_book_code: string | null; chapter: number | null }[]): Set<string> {
  const keys = new Set<string>();
  for (const h of hits) {
    if (h.chapter == null) continue;
    keys.add(`${h.book_code}:${h.chapter}`);
    if (h.pair_book_code) keys.add(`${h.pair_book_code}:${h.chapter}`);
  }
  return keys;
}

/** Research misconceptions for the chapters the agent retrieved. */
export function misconceptionsFor(hits: Parameters<typeof chapterKeys>[0]): ResearchMisconception[] {
  const keys = chapterKeys(hits);
  return MISCONCEPTIONS.filter((m) => m.chapters.some((c) => keys.has(c)));
}

export function misconceptionById(id: string | undefined): ResearchMisconception | undefined {
  return id ? MISCONCEPTIONS.find((m) => m.id === id) : undefined;
}

/** The block added to the agent's request. */
export function researchBlock(list: ResearchMisconception[]): string {
  if (!list.length) return "";
  return [
    "RESEARCH ON STUDENT MISCONCEPTIONS FOR THIS CHAPTER (documented in science-education research; these are NOT sources: the correction must still come from the SOURCES):",
    ...list.map((m) => `- [${m.id}] ${m.wrong} (${m.note})`),
  ].join("\n");
}
