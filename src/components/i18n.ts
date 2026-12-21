/** Interface text in English and Hindi; Tamil comes from src/lib/ta-strings.ts. Teaching content language is chosen separately. */
import { taOf, type UiLang } from "@/lib/ui-text";
export type { UiLang };

const STRINGS = {
  appName: { en: "Panda Teacher Companion", hi: "पांडा टीचर कम्पैनियन" },
  forTeachers: { en: "For teachers · CBSE Class 10 & 12", hi: "शिक्षकों के लिए · CBSE कक्षा 10 और 12" },
  outputLanguage: { en: "Kit language", hi: "किट की भाषा" },
  class: { en: "Class", hi: "कक्षा" },
  subject: { en: "Subject", hi: "विषय" },
  anySubject: { en: "Any subject", hi: "कोई भी विषय" },
  chapter: { en: "Chapter", hi: "अध्याय" },
  anyChapter: { en: "Any chapter", hi: "कोई भी अध्याय" },
  book: { en: "Book", hi: "पुस्तक" },
  askLabel: { en: "What do you want to teach?", hi: "आप क्या पढ़ाना चाहते हैं?" },
  askPlaceholder: {
    en: "A topic or question, e.g. \"Explain refraction of light\" or \"5-mark questions on federalism\"",
    hi: "कोई विषय या प्रश्न, जैसे \"प्रकाश का अपवर्तन समझाइए\" या \"संघवाद पर 5 अंक के प्रश्न\"",
  },
  make: { en: "Make teaching kit", hi: "टीचिंग किट बनाइए" },
  tryOne: { en: "Try one", hi: "इनमें से कोई आज़माइए" },
  steps: {
    en: ["Finding the chapter", "Drafting the kit", "Checking every fact against the book"],
    hi: ["अध्याय ढूँढ रहे हैं", "किट तैयार कर रहे हैं", "हर तथ्य को पुस्तक से जाँच रहे हैं"],
  },
  sources: { en: "Sources from the NCERT book", hi: "NCERT पुस्तक से स्रोत" },
  pages: { en: "pages", hi: "पृष्ठ" },
  copy: { en: "Copy", hi: "कॉपी" },
  copied: { en: "Copied", hi: "कॉपी हो गया" },
  print: { en: "Print / Save PDF", hi: "प्रिंट / PDF सेव" },
  extra: { en: "Extra · beyond the book", hi: "अतिरिक्त · पुस्तक से आगे" },
  review: { en: "For teachers. Review generated content before classroom use.", hi: "शिक्षकों के लिए। कक्षा में उपयोग से पहले सामग्री की जाँच कर लें।" },
  unofficial: {
    en: "Unofficial entry to the LearningPanda National AI Agents Hackathon 2026 · Team Render Nest",
    hi: "LearningPanda राष्ट्रीय AI एजेंट हैकाथॉन 2026 की अनौपचारिक प्रविष्टि · टीम रेंडर नेस्ट",
  },
  followUps: { en: "Change this kit", hi: "इस किट को बदलें" },
  simpler: { en: "Make it simpler", hi: "और सरल बनाइए" },
  another: { en: "Give another example", hi: "एक और उदाहरण" },
  shorter: { en: "Shorter", hi: "छोटा कीजिए" },
  inHindi: { en: "In Hindi", hi: "हिंदी में" },
  inEnglish: { en: "In English", hi: "अंग्रेज़ी में" },
  tryAgain: { en: "Try again", hi: "फिर से कोशिश करें" },
  pickChapter: { en: "Pick a chapter", hi: "अध्याय चुनिए" },
  welcomeTitle: { en: "Plan a lesson in a minute", hi: "एक मिनट में पाठ की तैयारी" },
  welcomeBody: {
    en: "Pick a class, type a topic, and get explanations, examples, stories, mnemonics, key terms, misconceptions, an activity and exam questions — each fact linked to its page in the NCERT book.",
    hi: "कक्षा चुनिए, विषय लिखिए, और पाइए व्याख्या, उदाहरण, कहानियाँ, स्मृति सूत्र, मुख्य शब्द, भ्रांतियाँ, गतिविधि और परीक्षा प्रश्न — हर तथ्य NCERT पुस्तक के पृष्ठ से जुड़ा हुआ।",
  },
  modelNote: { en: "Written by", hi: "लिखा गया" },
} as const;

type Key = keyof typeof STRINGS;

export function t<K extends Key>(key: K, lang: UiLang): (typeof STRINGS)[K]["en"] {
  const s = STRINGS[key];
  if (lang !== "ta") return s[lang] as (typeof STRINGS)[K]["en"];
  const en = s.en as string | readonly string[];
  return (typeof en === "string" ? taOf(en) : en.map(taOf)) as unknown as (typeof STRINGS)[K]["en"];
}

export const SECTION_LABELS: Record<string, { en: string; hi: string; ta?: string }> = {
  simple_explanation: { en: "Explain", hi: "व्याख्या" },
  engagement: { en: "Hook the class", hi: "कक्षा को जोड़ें" },
  detailed_explanation: { en: "Step by step", hi: "चरणबद्ध" },
  numerical: { en: "Worked solution", hi: "हल" },
  examples: { en: "Examples", hi: "उदाहरण" },
  stories: { en: "Stories", hi: "कहानियाँ" },
  mnemonics: { en: "Mnemonics", hi: "स्मृति सूत्र" },
  terms: { en: "Key terms", hi: "मुख्य शब्द" },
  misconceptions: { en: "Misconceptions", hi: "भ्रांतियाँ" },
  activity: { en: "Activity", hi: "गतिविधि" },
  exam: { en: "Exam practice", hi: "परीक्षा अभ्यास" },
  lesson_plan: { en: "Lesson plan", hi: "पाठ योजना" },
  summary: { en: "Summary", hi: "सारांश" },
  diagram: { en: "Diagram", hi: "चित्र" },
  links: { en: "Connections", hi: "संबंध" },
};

export const EXAMPLES: Record<UiLang, { label: string; cls: 10 | 12 }[]> = {
  ta: [
    { label: "ஒளிவிலகலை விளக்குக", cls: 10 },
    { label: "வினைத்திறன் வரிசைக்கு ஒரு நினைவுக் குறிப்பு", cls: 10 },
    { label: "இந்தியாவில் தேசியவாதம் பற்றி 40 நிமிடப் பாடத் திட்டம்", cls: 10 },
    { label: "மின்காந்தத் தூண்டல் பற்றி 5 மதிப்பெண் வினாக்கள்", cls: 12 },
    { label: "மின்சாரம் பாடத்தில் மாணவர்கள் சலிப்படைகிறார்கள். அவர்களை எப்படி ஈர்ப்பது?", cls: 10 },
  ],
  en: [
    { label: "Explain refraction of light", cls: 10 },
    { label: "Mnemonic for the reactivity series", cls: 10 },
    { label: "Plan a 40-minute lesson on Nationalism in India", cls: 10 },
    { label: "5-mark questions on electromagnetic induction", cls: 12 },
    { label: "My students get bored in Electricity. How do I hook them?", cls: 10 },
  ],
  hi: [
    { label: "प्रकाश का अपवर्तन समझाइए", cls: 10 },
    { label: "संघवाद किसे कहते हैं?", cls: 10 },
    { label: "आनुवंशिकता पर एक कहानी सुनाइए", cls: 10 },
    { label: "राष्ट्रीय आय पर 5 अंक के प्रश्न", cls: 12 },
    { label: "प्रकाश संश्लेषण को रोचक ढंग से कैसे पढ़ाएँ?", cls: 10 },
  ],
};
