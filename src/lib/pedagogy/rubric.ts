/**
 * The teacher's checklist for a kit. Teachers answer yes or no to each item; `npm run eval:ratings`
 * reports the share of "yes" per item, so the eval measures teaching quality as well as facts.
 * Kept free of server code so the browser can import it.
 */
export const RUBRIC = [
  { key: "accurate", en: "The facts are correct", hi: "तथ्य सही हैं" },
  { key: "level", en: "Right level for my class", hi: "मेरी कक्षा के स्तर के अनुसार" },
  { key: "misconceptions", en: "The misconceptions are ones my students have", hi: "भ्रांतियाँ वही हैं जो मेरे विद्यार्थियों में हैं" },
  { key: "thinking", en: "The questions test more than recall", hi: "प्रश्न केवल याद करने से आगे जाँचते हैं" },
  { key: "ready", en: "I would use it in class with few or no edits", hi: "मैं इसे कक्षा में थोड़े या बिना बदलाव के उपयोग करूँगा/करूँगी" },
] as const;

export type RubricKey = (typeof RUBRIC)[number]["key"];

export interface KitRating {
  answers: Partial<Record<RubricKey, boolean>>;
  comment: string;
}
