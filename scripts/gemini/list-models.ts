/** List the Gemini models this API key can use, so model IDs in .env.local are real. */
import { GoogleGenAI } from "@google/genai";

async function main() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const pager = await ai.models.list({ config: { pageSize: 100 } });
  for await (const m of pager) {
    const actions = (m.supportedActions ?? []).join(",");
    if (!/generateContent|embedContent/.test(actions)) continue;
    console.log(`${m.name?.replace("models/", "").padEnd(42)} ${actions}`);
  }
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
