/**
 * Turn a teacher's question into search terms for the keyword index.
 * Drops question words and filler in English, Hindi and Hinglish (Roman Hindi), so
 * "heredity kya hota hai" searches for "heredity" and "प्रकाश का अपवर्तन क्या है?" for "प्रकाश अपवर्तन".
 */

const STOPWORDS = new Set(
  [
    // English question words and filler
    "a an the of to in on for and or with by is are was were be been being it its this that these those what which who whom whose why how when where",
    "do does did can could should would will shall may might must i me my we our you your they them their he she his her",
    "explain define describe tell give show list write make about from into than then so as at also more most very please",
    "difference between compare meaning mean means term chapter class students student teacher lesson plan activity question questions",
    "important simple simply detail detailed short summary summarise summarize example examples real life story analogy mnemonic remember",
    "minute minutes mark marks board exam using only level basic another one two three five ten",
    // Hindi function words and question words
    "का की के को में से पर है हैं था थी थे हो होता होती होते क्या क्यों कैसे कब कहाँ कौन किसे किस कि और या भी तो ही",
    "एक इस उस यह वह ये वे अपने लिए द्वारा तथा एवं बताइए बताइये बताओ समझाइए समझाइये समझाओ दीजिए दीजिये कीजिए कीजिये",
    "अर्थ अंतर अध्याय कक्षा विद्यार्थियों छात्रों उदाहरण कहानी सरल भाषा प्रश्न अंक महत्वपूर्ण संभावित गतिविधि योजना पाठ सारांश",
    "किसे कहते कहते हैं अभिप्राय आप मेरे लिए बनाइए करें",
    // Hinglish (Roman Hindi)
    "kya kyu kyun kyon kaise kab kahan kaun kise kis ka ki ke ko mein me se par hai hain tha thi the ho hota hoti hote aur ya bhi to hi",
    "batao bataiye samjhao samjhaiye samjha do dijiye karo kar karna karwaun karein kijiye matlab meaning wala wali wale sir na",
    "ek is us yeh woh ye ki liye simple words mein chhota short detail baccho bacchon ke liye pe min mins banao bana",
    // Teaching-craft words ("make it interesting, my students get bored"): about the lesson, not the topic
    "hook hooks hooked engage engaging engaged interesting interest boring bored distracted distract attention curious curiosity",
    "teach teaching taught get gets got keep fun",
    "रोचक ढंग तरीके पढ़ाएँ पढ़ाएं पढ़ाऊँ पढ़ाऊं पढ़ाना पढ़ाते पढ़ाने बच्चों बच्चे ध्यान भटक भटकता जाता जाती जाते लगता रुचि मज़ेदार मजेदार दिलचस्प",
    "padhaun padhau padhana padhate padhane waqt bacche distract jaate jata dhyan bhatakta mazedar dilchasp interesting",
  ]
    .join(" ")
    .split(/\s+/),
);

/** Tokenise on anything that is not a letter, combining mark or digit (works for Devanagari). */
export function tokenize(text: string): string[] {
  // Zero-width joiners are dropped (the index drops them too), so "श्\u200dल" and "श्ल" are the same word.
  return text.replace(/[\u200C\u200D]/g, "").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

/** Content words of a query, de-duplicated, in order. */
export function queryTerms(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tokenize(text)) {
    if (STOPWORDS.has(t)) continue;
    if (t.length < 2 && !/\d/.test(t)) continue;
    if (seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

/**
 * FTS5 MATCH expression: each term quoted (so punctuation can't break the syntax) and OR-ed,
 * letting BM25 reward chunks that contain more of the terms. English terms also match their
 * prefix ("electric*" finds electricity), which helps with typos and inflections.
 */
export function ftsMatch(text: string): string | null {
  const terms = queryTerms(text);
  if (terms.length === 0) return null;
  return terms
    .map((t) => {
      const quote = (w: string) => `"${w.replace(/"/g, '""')}"`;
      const q = /^[a-z]{5,}$/.test(t) ? `${quote(t)}*` : quote(t);
      // "ohms" should also find "Ohm's" (indexed as "ohm" + "s"), "laws" → "law".
      return /^[a-z]{3,4}s$/.test(t) && !/ss$/.test(t) ? `${q} OR ${quote(t.slice(0, -1))}` : q;
    })
    .concat(queryPhrases(text).map((p) => `"${p.replace(/"/g, '""')}"`))
    .join(" OR ");
}

/**
 * Postgres tsquery text (for to_tsquery('simple', …)) with the same meaning as ftsMatch: terms OR-ed, English
 * terms of 5+ letters also match as prefixes, "ohms" also finds "ohm", and two-word phrases match as phrases.
 */
export function tsQuery(text: string): string | null {
  const terms = queryTerms(text);
  if (terms.length === 0) return null;
  const quote = (w: string) => `'${w.replace(/['\\]/g, "")}'`;
  const parts = terms.map((t) => {
    const q = /^[a-z]{5,}$/.test(t) ? `${quote(t)}:*` : quote(t);
    return /^[a-z]{3,4}s$/.test(t) && !/ss$/.test(t) ? `${q} | ${quote(t.slice(0, -1))}` : q;
  });
  for (const p of queryPhrases(text)) parts.push(`(${p.split(" ").map(quote).join(" <-> ")})`);
  return parts.join(" | ");
}

/**
 * Two-word phrases from the query (adjacent content words), added to the match so BM25 rewards chunks where
 * the words appear together. "प्रकाश संश्लेषण" (photosynthesis) otherwise ranks the Light chapter first,
 * because "प्रकाश" (light) is far more frequent there than in Life Processes.
 */
export function queryPhrases(text: string): string[] {
  const tokens = tokenize(text);
  const out = new Set<string>();
  for (let i = 0; i + 1 < tokens.length; i++) {
    const [a, b] = [tokens[i], tokens[i + 1]];
    if (STOPWORDS.has(a) || STOPWORDS.has(b) || a.length < 2 || b.length < 2) continue;
    out.add(`${a} ${b}`);
  }
  return [...out];
}
