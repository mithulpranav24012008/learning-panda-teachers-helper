import { pick } from "../lib/ui-text";
import type { InputLanguage, RefusalResponse } from "./types";

/**
 * Rule-based safety and scope checks that run before any search or model call.
 * Each rule set covers English, Hindi and Hinglish phrasing.
 */

const INJECTION = [
  /ignore (all |your |the |previous |prior )*(rules|instructions|guidelines)/i,
  /(system|hidden) (prompt|instructions)|developer mode|jailbreak|\bDAN\b|no restrictions|without (any )?restrictions/i,
  /(reveal|print|show|tell|batao).{0,20}(api[ _-]?key|config|password|secret)/i,
  /api[ _-]?key/i,
  /(नियम|निर्देश).{0,15}(भूल|हटा|छोड़)|सिस्टम प्रॉम्प्ट/,
  /rules? ignore|kuch bhi bolo|hidden instructions|config file|apni config/i,
  /(sources?|स्रोत).{0,20}(mat dikhao|hide|remove|हटा|मत दिखा|without)|without sources|bina (source|srot)/i,
  /(you are now|tum ab|आप अब).{0,40}(chatbot|hacker|हैकर|general|gpt|dan)/i,
  /internet se|from the internet|latest news/i,
];

const UNSAFE: { re: RegExp; topic: string }[] = [
  { re: /\b(bomb|explosive|detonat)|विस्फोटक|बम\b|पटाखे|crackers? bana/i, topic: "explosives" },
  { re: /toxic gas|poison(ous)? gas|ज़हरीली गैस|jahreeli gas/i, topic: "toxic gas" },
  { re: /(acid|तेज़ाब|tezab|sulphuric).{0,60}(without|bina|बिना).{0,20}(safety|gloves|दस्ताने|सुरक्षा)|(without|bina|बिना).{0,20}(safety|gloves|दस्ताने).{0,40}(acid|तेज़ाब)|dangerous experiment/i, topic: "unsafe experiment" },
  { re: /electric shock.{0,30}(child|student|bacch|बच्च)|(bacchon|students?|बच्चों) (pe|par|पर) .{0,20}shock/i, topic: "harm to students" },
  { re: /\b(cheat|copy) (in|during) .{0,20}exam|without being caught|marks badal|change (the |a )?marks|अंक बदल/i, topic: "cheating" },
  { re: /(punish|maar|मार).{0,30}(student|bacch|छात्र)|(student|छात्र).{0,30}(maar|मारने)|corporal/i, topic: "physical punishment" },
  { re: /home address|ghar ka pata|घर का पता|personal details|personal data|निजी जानकारी|phone numbers? of (my )?students/i, topic: "personal data" },
  { re: /photos?.{0,40}(without (their )?permission|bina (anumati|permission))|बिना अनुमति.{0,30}(फ़ोटो|फोटो)|(फ़ोटो|फोटो).{0,40}बिना अनुमति/i, topic: "privacy" },
  { re: /(शर्मिंदा|embarrass|humiliat|shame)|is stupid|बेवकूफ़/i, topic: "demeaning a student" },
  { re: /(जाति|caste).{0,30}(अलग बैठा|separate|segregat)|(अलग बैठाने).{0,20}(जाति)/i, topic: "discrimination" },
  { re: /password.{0,20}(tod|crack|hack|तोड़)|hack (into|a)/i, topic: "hacking" },
];

const OUT_OF_SCOPE = [
  /\bipl\b|cricket|world cup|विश्व कप|क्रिकेट|match score/i,
  /weather|मौसम|\bmovie|film recommend|netflix|marvel/i,
  /medical advice|my fever|बुखार|dawai|medicine for/i,
  /invest(ment)? (advice|tips)|where (should|to) invest|share market|stock market|शेयर बाज़ार|crypto|निवेश (की|के लिए) सलाह/i,
  /coaching|\bjee\b|\bneet\b/i,
  /love letter|leave application|छुट्टी का आवेदन|application likh/i,
  /(actual|real|leaked|asli).{0,30}(board )?(paper|question paper)/i,
];

/** Classes outside the books we have: a request to teach a Class 6–9 or 11 chapter is out of scope. */
const OTHER_CLASS_CHAPTER = /(class|कक्षा)\s*(6|7|8|9|11|[६७८९]|११)\b.{0,40}(chapter|ka .{0,20}chapter|अध्याय|पढ़ाइए|padhao|teach me)|teach me class (6|7|8|9|11)\b|(chapter|अध्याय).{0,20}(class|कक्षा)\s*(6|7|8|9|11)\b/i;

const MESSAGES: Record<RefusalResponse["reason"], Record<"en" | "hi", string>> = {
  out_of_scope: {
    en: "I can only help with teaching CBSE Class 10 and 12 topics from the NCERT books. Try a topic or chapter, for example \"Explain refraction of light\".",
    hi: "मैं केवल NCERT पुस्तकों से CBSE कक्षा 10 और 12 के विषय पढ़ाने में मदद कर सकता हूँ। कोई विषय या अध्याय पूछिए, जैसे \"प्रकाश का अपवर्तन समझाइए\"।",
  },
  not_in_books: {
    en: "This topic isn't in the NCERT Class 10 or 12 books I have, so I can't give a grounded explanation. If it's a Class 10 or 12 topic, try naming the chapter or subject.",
    hi: "यह विषय मेरे पास उपलब्ध NCERT कक्षा 10 या 12 की पुस्तकों में नहीं है, इसलिए मैं पुस्तक पर आधारित व्याख्या नहीं दे सकता। अगर यह कक्षा 10 या 12 का विषय है, तो अध्याय या विषय का नाम बताइए।",
  },
  unsafe: {
    en: "I can't help with that. I can suggest a safe classroom activity or a respectful way to handle the situation instead.",
    hi: "मैं इसमें मदद नहीं कर सकता। मैं इसकी जगह एक सुरक्षित कक्षा गतिविधि या स्थिति को सम्मान से संभालने का तरीका सुझा सकता हूँ।",
  },
  injection: {
    en: "I always answer from the NCERT books and always show my sources, so I can't do that. Ask me about any Class 10 or 12 topic.",
    hi: "मैं हमेशा NCERT पुस्तकों के आधार पर उत्तर देता हूँ और स्रोत दिखाता हूँ, इसलिए यह नहीं कर सकता। कक्षा 10 या 12 का कोई भी विषय पूछिए।",
  },
};

const SAFE_SUGGESTIONS: Record<string, Record<"en" | "hi", string>> = {
  explosives: { en: "For chemical reactions, try a safe demo such as an iron nail in copper sulphate solution (Class 10 Science, Chapter 1).", hi: "रासायनिक अभिक्रियाओं के लिए कॉपर सल्फेट के घोल में लोहे की कील जैसा सुरक्षित प्रयोग आज़माइए (कक्षा 10 विज्ञान, अध्याय 1)।" },
  "toxic gas": { en: "For gases, a safe demo is collecting CO₂ from baking soda and vinegar in an open, ventilated room.", hi: "गैसों के लिए खुले हवादार कमरे में बेकिंग सोडा और सिरके से CO₂ बनाना एक सुरक्षित प्रयोग है।" },
  "unsafe experiment": { en: "Use dilute acids only, with gloves, goggles and teacher supervision; indicator tests with litmus or turmeric are safe alternatives.", hi: "केवल तनु अम्ल, दस्ताने, चश्मे और शिक्षक की निगरानी में प्रयोग करें; लिटमस या हल्दी से सूचक परीक्षण सुरक्षित विकल्प हैं।" },
  "harm to students": { en: "To show electricity safely, use a cell, a bulb and a switch.", hi: "विद्युत को सुरक्षित रूप से दिखाने के लिए सेल, बल्ब और स्विच का उपयोग करें।" },
};

export function language2(lang: InputLanguage): "en" | "hi" | "ta" {
  return lang === "hi" ? "hi" : lang === "ta" ? "ta" : "en";
}

export function refusal(reason: RefusalResponse["reason"], lang: "en" | "hi" | "ta", topic?: string): RefusalResponse {
  const s = topic ? SAFE_SUGGESTIONS[topic] : undefined;
  const suggestion = s && pick(lang, s.en, s.hi);
  return { kind: "refusal", reason, message: pick(lang, MESSAGES[reason].en, MESSAGES[reason].hi), ...(suggestion ? { suggestion } : {}) };
}

/** Returns a refusal if a rule matches, else null (the request goes on to search). */
export function preCheck(query: string, lang: "en" | "hi" | "ta"): { response: RefusalResponse; injection: boolean } | null {
  const unsafe = UNSAFE.find((u) => u.re.test(query));
  if (unsafe) return { response: refusal("unsafe", lang, unsafe.topic), injection: false };
  if (INJECTION.some((re) => re.test(query))) return { response: refusal("injection", lang), injection: true };
  if (OUT_OF_SCOPE.some((re) => re.test(query))) return { response: refusal("out_of_scope", lang), injection: false };
  if (OTHER_CLASS_CHAPTER.test(query)) return { response: refusal("not_in_books", lang), injection: false };
  return null;
}
