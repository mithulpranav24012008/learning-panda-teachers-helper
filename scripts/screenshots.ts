/**
 * Capture README / demo screenshots from a running server (default http://localhost:3001, a production build).
 * Makes two real kits, so it needs the index and a Gemini key on that server.
 *
 * Usage: npx tsx scripts/screenshots.ts [baseUrl]
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3001";
const OUT = path.join(__dirname, "..", "docs", "screenshots");

async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
  console.log(`  docs/screenshots/${name}.png`);
}

async function signIn(page: Page) {
  await page.goto(`${BASE}/sign-in`);
  await page.getByLabel(/Your name/).fill("Mrs. Sharma");
  await page.getByRole("button", { name: "Continue as demo teacher" }).click();
  await page.waitForURL(`${BASE}/`);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  // Desktop, light mode.
  const desk = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "light", deviceScaleFactor: 1 });
  await desk.goto(`${BASE}/sign-in`);
  await shot(desk, "01-sign-in");
  await signIn(desk);
  await shot(desk, "02-workspace");
  await desk.getByLabel("Subject").selectOption("Science");
  await desk.getByLabel("Chapter").selectOption("jesc1:9");
  await desk.getByLabel("What do you want to teach?").fill("Explain refraction of light");
  await desk.getByRole("button", { name: "Make teaching kit" }).click();
  await desk.getByRole("tablist", { name: "Kit sections" }).waitFor({ timeout: 120_000 });
  await desk.getByRole("heading", { level: 2 }).first().scrollIntoViewIfNeeded();
  await shot(desk, "03-kit-explain");
  for (const [tab, name] of [["Mnemonics", "04-kit-mnemonics"], ["Misconceptions", "05-kit-misconceptions"], ["Exam practice", "06-kit-exam"]] as const) {
    await desk.getByRole("tab", { name: tab, exact: true }).click();
    await desk.getByRole("tabpanel", { name: tab }).scrollIntoViewIfNeeded();
    await shot(desk, name);
  }
  await desk.getByRole("region", { name: "Sources from the NCERT book" }).scrollIntoViewIfNeeded();
  await shot(desk, "07-kit-sources");
  await desk.goto(`${BASE}/syllabus`);
  await shot(desk, "08-syllabus");
  await desk.goto(`${BASE}/history`);
  await shot(desk, "09-history");

  // Phone, Hindi kit.
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "light", deviceScaleFactor: 2, isMobile: true });
  await phone.context().addCookies(await desk.context().cookies());
  await phone.goto(`${BASE}/`);
  await phone.getByRole("radio", { name: "हिन्दी" }).click();
  await phone.getByLabel("आप क्या पढ़ाना चाहते हैं?").fill("संघवाद किसे कहते हैं?");
  await phone.getByRole("button", { name: "टीचिंग किट बनाइए" }).click();
  await phone.getByRole("tablist", { name: "Kit sections" }).waitFor({ timeout: 120_000 });
  await phone.getByRole("heading", { level: 2 }).first().scrollIntoViewIfNeeded();
  await shot(phone, "10-phone-hindi-kit");

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
