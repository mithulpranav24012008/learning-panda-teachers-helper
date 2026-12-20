import { devanagariShare } from "../lib/text/tokens";
import { tamilShare } from "../lib/lang";
import { parseHints, type QueryHints } from "../lib/search/hints";
import { queryTerms } from "../lib/search/query-terms";
import type { FollowUp, InputLanguage, Intent } from "./types";

/** Roman-script words that only appear in Hindi, used to tell Hinglish from English. */
const HINGLISH_MARKERS =
  /\b(kya|kyu|kyun|kaise|kab|kahan|kaun|kise|hai|hain|hota|hoti|hote|batao|bataiye|samjhao|samjha|karo|karna|karwaun|kijiye|dijiye|nikalo|mein|ka|ki|ke|ko|aur|bhi|wala|wali|wale|yaad|kahani|matlab|bacchon|baccho|isko|kitna|kitni|tarika|tareeka|do na|lagi|lage)\b/i;

export function detectLanguage(query: string): InputLanguage {
  if (devanagariShare(query) > 0.4) return "hi";
  if (tamilShare(query) > 0.4) return "ta";
  return HINGLISH_MARKERS.test(query) ? "hinglish" : "en";
}

/**
 * Words about the lesson rather than the topic ("make it interesting", "students get bored", "ध्यान भटक जाता है").
 * Every kit has a hook section anyway; this only keeps such words out of the meaning-based search.
 * Avoids subject words like "focus" (optics) and "Hooke".
 */
export const CRAFT_WORDS = /\bhooks?\b|\bhooked\b|engag(e|ing)|interesting|\bbor(ed|ing)\b|distract|attention|curiosity|curious|dhyan|ध्यान (भटक|खींच|बनाए|लगा)|रोचक|रुचि|मज़ेदार|मजेदार|\bmazedar\b|\bdilchasp|दिलचस्प/i;

/** Order matters: the first matching pattern wins, so more specific intents come first. */
const INTENT_PATTERNS: [Intent, RegExp][] = [
  ["lesson_plan", /lesson plan|\bplan\b.{0,30}\blesson|\blesson\b.{0,12}\bplan|पाठ योजना|\bperiods?\b|कालांश/i],
  ["summary", /summar|सारांश|\boverview\b/i],
  ["exam", /\bquestions?\b|\bexam\b|\bboard (exam|ke liye|paper)\b|\bmarks?\b|case[- ]based|प्रश्न|अंक के|\bpyq\b/i],
  ["mnemonic", /mnemonic|yaad|याद|\btrick\b|स्मृति सूत्र|memory aid/i],
  ["story", /\bstor(y|ies)\b|kahani|कहानी|analogy|उपमा/i],
  ["activity", /activit|गतिविधि|role[- ]play|debate|वाद-विवाद|demonstrat/i],
  ["diagram", /diagram|\bdraw\b|चित्र|ray diagram|\bmap\b|मानचित्र|labell?ed/i],
  ["links", /\blink\b|connect|relat(e|ion)|संबंध|जोड़/i],
  ["compare", /differen|compare|comparison|\bvs\.?\b|versus|अंतर|\bfark\b|तुलना/i],
  ["numerical", /\b(find|calculate|compute)\b|ज्ञात (कीजिए|करें)|nikalo|\bvalue\b|[=]|\d+(?:\.\d+)?\s*(?:Ω|ohm|cm|mm|km|m|kg|g|s|v|a|w|j|n|d|°|%|rs|₹|सेमी|मीटर|मी|किग्रा|वोल्ट|ऐम्पियर|एम्पियर|ओम|वाट|डाइऑप्टर)(?![A-Za-z\u0900-\u097F])/i],
  ["example", /example|udaharan|उदाहरण/i],
  ["process", /\bsteps?\b|\bprocess\b|procedure|प्रक्रिया|चरण/i],
  ["definition", /\bmeaning\b|\bdefine\b|\bwhat (is|are|does)\b|kya (hai|hota|hoti)|क्या (है|होता)|किसे कहते|अर्थ|\bterm\b|अभिप्राय/i],
];

export function detectIntent(query: string): Intent {
  for (const [intent, re] of INTENT_PATTERNS) if (re.test(query)) return intent;
  return "explain";
}

const FOLLOWUP_PATTERNS: [Exclude<FollowUp, null>, RegExp][] = [
  ["language", /\b(in|into) (hindi|english)\b|(hindi|english) (mein|me)\b|हिंदी में|हिन्दी में|अंग्रेज़ी में|अंग्रेजी में/i],
  ["simpler", /simpler|make it simple|easier|aasan|asaan|आसान|सरल भाषा|saral|weak students|कमज़ोर/i],
  ["another", /another|one more|ek aur|एक और|aur ek/i],
  ["shorter", /shorten|shorter|bullet points|short mein|छोटा/i],
  ["add", /^\s*(add|also add|include)\b|जोड़िए|add karo|bhi add|bhi do\b/i],
];

/** A follow-up refers to the earlier kit and has little topic of its own. */
export function detectFollowUp(query: string): FollowUp {
  const short = queryTerms(query).length <= 4 || /^\s*\[/.test(query);
  if (!short) return null;
  for (const [kind, re] of FOLLOWUP_PATTERNS) if (re.test(query)) return kind;
  if (/^\s*(aur|और|more|and)\b/i.test(query) && queryTerms(query).length <= 2) return "add";
  return null;
}

/** Class the teacher says the material is for ("for Class 6", "कक्षा 7 के लिए"), even outside 10 and 12. */
export function requestedClass(query: string): number | null {
  const m = query.match(/(?:\bclass|कक्षा)\s*(\d{1,2}|[०-९]{1,2})\b/i);
  if (!m) return null;
  const n = Number(m[1].replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d))));
  return n >= 1 && n <= 12 ? n : null;
}

export interface Understanding {
  language: InputLanguage;
  intent: Intent;
  followUp: FollowUp;
  hints: QueryHints;
  terms: string[];
  requestedClass: number | null;
}

export function understand(query: string): Understanding {
  return {
    language: detectLanguage(query),
    intent: detectIntent(query),
    followUp: detectFollowUp(query),
    hints: parseHints(query),
    terms: queryTerms(query),
    requestedClass: requestedClass(query),
  };
}
