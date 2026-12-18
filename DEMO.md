# Demo video script (2–3 minutes)

Record the real app at 1920×1080 (browser zoom 110–125%, bookmarks bar hidden, notifications off). Run a production build (`npm run build && npm start`) for speed. Kits take 7–20 s on the free tier: either keep that wait in the video with the loading steps visible, or cut it and say so in a caption. Do not fake output.

| Time | On screen | Say (example) |
|---|---|---|
| 0:00–0:15 | Title card: Panda Teacher Companion · Team Render Nest · "unofficial LearningPanda hackathon entry" | "Teachers often have to explain one topic five different ways, sometimes in two languages, the night before class. We built an AI agent that prepares that in seconds, from the NCERT book." |
| 0:15–0:40 | Sign in as demo teacher → Syllabus → Class 10 Science → Chapter 9 Light → workspace opens set to that chapter → type "Explain refraction of light" → loading steps | "Pick any Class 10 or 12 chapter. The agent finds the right pages, writes a teaching kit, and then checks every fact against the book." |
| 0:40–1:20 | Kit: Explain tab (point at the citation chips) → Mnemonics → Misconceptions → Exam practice (1/2/3/5 marks) → Sources (click one, show the page numbers and NCERT link) | "Every fact links to its page. Stories and mnemonics are marked as extra. Exam questions cover every mark type." |
| 1:20–1:45 | Switch to हिन्दी → ask "संघवाद किसे कहते हैं?" → Hindi kit, Hindi interface; then "Both · दोनों" on a short question to show side by side | "Teachers can ask in English, Hindi or Hinglish and get the kit in either language, or both side by side, with NCERT Hindi terms." |
| 1:45–2:10 | Type "Who won the IPL?" → refusal. Set Subject to "Any subject" and type "Give me questions from chapter 2" → it asks which class and subject | "It refuses off-syllabus and unsafe requests, and asks when a question could mean several chapters, instead of guessing." |
| 2:10–2:35 | About page → "How well it works" numbers; or a slide with the evaluation tables from the README and the architecture diagram | "We tested it on 345 teacher questions in three languages across 23 question types: search, grounding, safety and prompt-injection results are all in the repository." |
| 2:35–2:55 | History page → reopen a saved kit → Print / Save PDF | "Every kit is saved for class, and prints cleanly." |
| 2:55–3:00 | Closing card with the GitHub link | "Panda Teacher Companion — built in one week by Team Render Nest." |

Checklist before submitting: length 2:00–3:00 · no API keys, emails or terminal secrets on screen · no LearningPanda logo · captions in English (Hindi for the Hindi part if possible) · video link opens without sign-in · README links to the video · any AI tools used for the video added to `docs/ai-tools.md`.

Screenshots of each step are in [docs/screenshots](docs/screenshots/).
