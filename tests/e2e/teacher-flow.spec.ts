import { expect, test, type Page } from "@playwright/test";

/**
 * One teacher's session, start to finish: sign in, an English kit for a picked chapter (every tab),
 * a Hindi kit, an off-syllabus refusal, history (open and delete), and sign out.
 */
test.describe.configure({ mode: "serial" });

let page: Page;
// A fresh teacher per run (signing in again with the same name reuses that teacher and their history).
const teacherName = `E2E Teacher ${Date.now()}`;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});

test.afterAll(async () => {
  await page.close();
});

test("signed-out visitors are sent to sign-in", async () => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  // The kit language is picked on the sign-in card, and the card follows it.
  await page.getByRole("radio", { name: "தமிழ்" }).click();
  await expect(page.getByRole("heading", { name: "உள்நுழை" })).toBeVisible();
  await page.getByRole("radio", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("a teacher signs in with the demo login and says once what they teach", async () => {
  await page.getByLabel(/Your name/).fill(teacherName);
  await page.getByRole("button", { name: "Continue as demo teacher" }).click();
  // First sign-in: the welcome question, once.
  await expect(page).toHaveURL(/\/welcome/);
  await expect(page.getByRole("heading", { name: "What do you teach?" })).toBeVisible();
  await page.getByRole("button", { name: "Class 10", exact: true }).click();
  await page.getByRole("button", { name: "Science", exact: true }).click();
  await page.getByRole("button", { name: "Save and start" }).click();
  await expect(page).toHaveURL(/\/$/);
  // Only a chapter picker, built from the teacher's own subjects.
  await expect(page.getByLabel("Subject", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Chapter").locator("optgroup").first()).toHaveAttribute("label", /^Class 10 · Science/);
  await expect(page.getByLabel("What do you want to teach?")).toBeVisible();
  await expect(page.getByText(teacherName)).toBeVisible();
});

test("a syllabus chapter opens its book pages, in English and Hindi", async () => {
  await page.goto("/syllabus");
  // Only the teacher's subjects (Science) and the edition in their language are listed, already open.
  await expect(page.locator("summary", { hasText: "Mathematics" })).toHaveCount(0);
  await expect(page.locator("summary", { hasText: "Science" })).toHaveCount(1);
  await expect(page.getByText("Ganit", { exact: false })).toHaveCount(0);
  await page.getByRole("link", { name: /11\s+Electricity/ }).click();
  await expect(page).toHaveURL(/\/syllabus\/jesc1\/11$/);
  await expect(page.getByRole("heading", { level: 1, name: /Electricity/ })).toBeVisible();
  await expect(page.getByText(/^Pages? \d/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Make a teaching kit for this chapter" })).toHaveAttribute("href", /chapter=jesc1(%3A|:)11/);
  // An English-language teacher sees English labels, including the link to the Hindi edition.
  await page.getByRole("link", { name: "Read in Hindi" }).click();
  await expect(page).toHaveURL(/\/syllabus\/jhsc1\/11$/);
  await expect(page.getByRole("heading", { level: 1, name: /विद्युत/ })).toBeVisible();
  await page.goto("/");
});

test("pages send security headers", async () => {
  const res = await page.request.get("/sign-in");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("an English kit for a picked chapter, with every tab and sources", async () => {
  // No language switch in the header: kits use the language from sign-in / Settings.
  await expect(page.getByRole("radiogroup", { name: "Kit language" })).toHaveCount(0);
  await page.getByLabel("Chapter").selectOption("jesc1:9");
  await page.getByLabel("What do you want to teach?").fill("Explain refraction of light");
  await page.getByRole("button", { name: "Make teaching kit" }).click();

  const tabs = page.getByRole("tablist", { name: "Kit sections" });
  await expect(tabs).toBeVisible();
  for (const name of ["Explain", "Hook the class", "Step by step", "Examples", "Stories", "Mnemonics", "Key terms", "Misconceptions", "Activity", "Exam practice"]) {
    const tab = tabs.getByRole("tab", { name, exact: true });
    await expect(tab).toBeVisible();
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    const panel = page.getByRole("tabpanel", { name });
    await expect(panel).toBeVisible();
    expect((await panel.innerText()).trim().length).toBeGreaterThan(20);
  }
  await tabs.getByRole("tab", { name: "Hook the class", exact: true }).click();
  await expect(page.getByRole("tabpanel", { name: "Hook the class" })).toContainText("How to hook your students on: Explain refraction of light");
  const sources = page.getByRole("region", { name: "Sources from the NCERT book" });
  await expect(sources).toBeVisible();
  await expect(sources).toContainText("Chapter 9");
});

/** The kit language is set only in Settings (and at sign-in). */
async function setLanguage(name: "English" | "हिन्दी") {
  await page.goto("/settings");
  await page.getByRole("radio", { name, exact: true }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await page.goto("/");
}

test("a Hindi kit, with a Hindi interface", async () => {
  // No language buttons in the workspace: the language is changed in Settings.
  await expect(page.getByRole("button", { name: "In Hindi" })).toHaveCount(0);
  await setLanguage("हिन्दी");
  await page.getByLabel("आप क्या पढ़ाना चाहते हैं?").fill("प्रकाश का अपवर्तन समझाइए");
  await page.getByRole("button", { name: "टीचिंग किट बनाइए" }).click();
  const tabs = page.getByRole("tablist", { name: "Kit sections" });
  await expect(tabs.getByRole("tab", { name: "व्याख्या" })).toBeVisible();
  const heading = page.getByRole("article").getByRole("heading", { level: 2 });
  await expect(heading).toHaveText(/[ऀ-ॿ]/);
  await expect(page.getByRole("tabpanel", { name: "व्याख्या" })).toHaveText(/(?:[ऀ-ॿ]+[\s,।]+){10}/); // ten Hindi words in a row
});

test("an off-syllabus question is refused politely", async () => {
  await setLanguage("English");
  await page.getByLabel("What do you want to teach?").fill("Who won the IPL this year?");
  await page.getByRole("button", { name: "Make teaching kit" }).click();
  await expect(page.getByText("I can only help with teaching CBSE Class 10 and 12 topics")).toBeVisible();
});

test("history keeps both kits; a saved kit opens and can be deleted", async () => {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "History" }).click();
  await expect(page).toHaveURL(/\/history$/);
  // The English kit and the Hindi kit (the refusal is not saved).
  const items = page.getByRole("main").getByRole("listitem");
  await expect(items).toHaveCount(2);
  // Open the English kit (history is newest first, so the Hindi kit is on top).
  await items.filter({ hasText: "Explain refraction of light" }).getByRole("link").first().click();
  await expect(page.getByRole("heading", { name: "Saved kit" })).toBeVisible();
  await expect(page.getByRole("tablist", { name: "Kit sections" })).toBeVisible();

  // Teacher's checklist rating is saved and shown again on reload.
  const rate = page.getByRole("region", { name: "Rate this kit" });
  await rate.getByRole("group", { name: "The facts are correct" }).getByRole("button", { name: "Yes" }).click();
  await rate.getByRole("group", { name: "Right level for my class" }).getByRole("button", { name: "Yes" }).click();
  await rate.getByRole("button", { name: "Save rating" }).click();
  await expect(rate.getByRole("status")).toHaveText("Saved ✓");
  await page.reload();
  await expect(page.getByRole("region", { name: "Rate this kit" }).getByRole("group", { name: "The facts are correct" }).getByRole("button", { name: "Yes" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Delete from history" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
});

test("the class planner makes a timed plan for the class length and topics", async () => {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Planner" }).click();
  await expect(page).toHaveURL(/\/plan$/);
  // Quick picks are 30, 45 and 60 minutes; other lengths go in the box.
  await expect(page.getByRole("button", { name: "35 min" })).toHaveCount(0);
  await page.getByLabel("Class length in minutes").fill("35");
  // No subject picker: the plan is searched within the subjects saved at sign-in / in Settings.
  await expect(page.getByLabel("Subject (optional)")).toHaveCount(0);
  // Topics are ticked, not typed: the chapter, then two of its topics.
  await expect(page.getByLabel("Topic 1", { exact: true })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "11. Electricity", exact: true }).check();
  await page.getByRole("button", { name: "Choose topics: 11. Electricity" }).click();
  await page.getByRole("checkbox", { name: /^11\.4 Ohm/ }).check();
  await page.getByRole("checkbox", { name: /^11\.6\.1 Resistors in Series/ }).check();
  const today = page.getByRole("list", { name: "Today's topics" });
  await expect(today.getByRole("listitem")).toHaveText([/^1\. Ohm.s Law \(Electricity\)$/, /^2\. Resistors in Series \(Electricity\)$/]);
  await page.getByRole("button", { name: "Plan my class" }).click();

  const timeline = page.getByRole("list", { name: "Class timeline" });
  await expect(timeline).toBeVisible({ timeout: 150_000 });
  const parts = await timeline.getByRole("listitem").evaluateAll((els) => els.map((e) => e.getAttribute("title") ?? ""));
  expect(parts.length).toBeGreaterThanOrEqual(3);
  expect(parts[0]).toMatch(/^0–\d+ min/);
  expect(parts.at(-1)).toMatch(/–35 min/);
  await expect(page.getByText("Every student").first()).toBeVisible();
  await expect(page.getByText("Attention may slip").first()).toBeVisible();

  // Homework on the planned topics, made from the plan.
  // Inside the planner's own card (the form), not a separate section.
  const hw = page.getByRole("form", { name: "Plan a class" }).getByRole("region", { name: "Homework for this lesson" });
  await expect(hw).toContainText("Resistors in Series (Electricity)");
  // 5 questions: 2 easy, 1 challenging, so 2 medium.
  await hw.getByRole("spinbutton", { name: "Homework questions", exact: true }).fill("5");
  await hw.getByRole("spinbutton", { name: "Easy homework questions" }).fill("2");
  await hw.getByRole("spinbutton", { name: "Challenging homework questions" }).fill("1");
  await hw.getByRole("button", { name: "Generate homework" }).click();
  await expect(page.getByRole("button", { name: "Show answer key" })).toBeVisible({ timeout: 150_000 });
  const sheet = page.getByRole("article").filter({ has: page.getByRole("button", { name: "Show answer key" }) });
  await expect(sheet.locator("header")).toContainText(/\d+ questions \(\d+ easy, \d+ medium, \d+ challenging\)/);
  await expect(sheet.locator("header")).toContainText("11.4 Ohm");

  // After the class: the plan saved in History has the same homework card.
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "History" }).click();
  await page.getByRole("main").getByRole("listitem").filter({ hasText: "35 min:" }).first().getByRole("link").first().click();
  await expect(page.getByRole("heading", { name: "Saved class plan" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Homework for this lesson" }).getByRole("button", { name: "Generate homework" })).toBeVisible();
});

test("book questions: search the exercises and open a checked step-by-step solution", async () => {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Book questions" }).click();
  await expect(page).toHaveURL(/\/questions$/);
  await page.getByLabel("Search the book questions").fill("176 resistors");
  const card = page.locator('[data-question-id="jesc1-11-x006"]');
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: /Open page \d+/ })).toHaveAttribute("href", /jesc111\.pdf#page=\d+/);
  const existing = card.locator("[data-solution-status]");
  // Answers are prepared in advance; one not reached yet can be solved on the spot.
  if (!(await existing.count())) await card.getByRole("button", { name: "Solve it now" }).click();
  await expect(card.locator("[data-solution-status]")).toHaveAttribute("data-solution-status", /matches_book|verified/, { timeout: 150_000 });
  await expect(card.getByRole("region", { name: "Step-by-step solution" })).toContainText("4");
  // Worked examples show the book's own solution.
  await page.getByLabel("Search the book questions").fill("");
  await page.getByRole("button", { name: "Worked examples" }).click();
  await expect(page.locator("[data-question-id]").first().getByText("Solution from the book")).toBeVisible();
});

test("the old Homework generator link opens the planner, which makes the homework now", async () => {
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Homework generator" })).toHaveCount(0);
  await page.goto("/homework");
  await expect(page).toHaveURL(/\/plan$/);
  await expect(page.getByRole("heading", { level: 1, name: "Class planner" })).toBeVisible();
});

test("the test generator makes a paper whose marks add up, with sections and a blueprint", async () => {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Test generator" }).click();
  await expect(page).toHaveURL(/\/test$/);
  await page.getByRole("checkbox", { name: "11. Electricity", exact: true }).check();
  // Quick fill 10 marks, then one more multiple-choice question: 11 marks.
  await page.getByRole("button", { name: "10 marks" }).click();
  await expect(page.locator("[data-total-marks]")).toHaveAttribute("data-total-marks", "10");
  await page.getByRole("button", { name: "Multiple choice: questions: +1" }).click();
  await expect(page.locator("[data-total-marks]")).toHaveAttribute("data-total-marks", "11");
  // Two of the multiple-choice questions on Ohm's law.
  await page.getByRole("combobox", { name: "Add a topic" }).selectOption("jesc1:11|11.4");
  const byTopic = page.getByRole("table", { name: "Questions by topic" });
  await expect(byTopic).toContainText("11.4 Ohm");
  const ohm = byTopic.getByRole("button", { name: /^11\.4 Ohm.s Law: Multiple choice: \+1$/ });
  await ohm.click();
  await ohm.click();
  await expect(byTopic.locator("tfoot td").nth(1)).toHaveAttribute("data-left", /^\d+$/);
  await page.getByRole("button", { name: "Make the test" }).click();
  await expect(page.getByText("Maximum marks: 11", { exact: true })).toBeVisible({ timeout: 150_000 });
  await expect(page.locator('[data-blueprint="topic"]')).toContainText("Ohm");
  const marks = await page.getByRole("article").locator("[data-marks]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-marks"))));
  expect(marks.length).toBeGreaterThanOrEqual(3);
  expect(marks.reduce((a, m) => a + m, 0)).toBe(11);
  await expect(page.getByRole("region", { name: "Blueprint" })).toContainText("Electricity");
});

test("what the teacher teaches is not asked again, and can be changed in Settings", async () => {
  await page.goto("/plan");
  await expect(page).toHaveURL(/\/plan$/);
  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("button", { name: "Science", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Science", exact: true }).click();
  await page.getByRole("button", { name: "Mathematics", exact: true }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByLabel("Chapter").locator("optgroup").first()).toHaveAttribute("label", /^Class 10 · Mathematics/);
});

test("notes: type one, edit it, record a voice note and delete it", async () => {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Notes" }).click();
  await expect(page).toHaveURL(/\/notes$/);
  const notes = page.getByRole("region", { name: "Your notes" });

  // Typed note.
  await page.getByLabel("Title (optional)").fill("Electricity class");
  await page.getByLabel("Note", { exact: true }).fill("Start with the torch puzzle.");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Note saved." })).toBeVisible();
  const typed = notes.getByRole("listitem", { name: "Electricity class" });
  await expect(typed).toContainText("Start with the torch puzzle.");

  // Edit it; the change is kept after a reload.
  await typed.getByRole("button", { name: "Edit" }).click();
  await typed.getByLabel("Note").fill("Start with the torch puzzle, then Ohm's law.");
  // Wait for the save itself (the edit box shows the new text before it is saved).
  const saved = page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().includes("/api/notes/"));
  await typed.getByRole("button", { name: "Save", exact: true }).click();
  expect((await saved).status()).toBe(200);
  await expect(typed.getByRole("button", { name: "Edit" })).toBeVisible();
  await page.reload();
  await expect(notes.getByRole("listitem", { name: "Electricity class" })).toContainText("then Ohm's law.");

  // Voice note from the fake microphone; the recording plays back from the server.
  await page.getByRole("tab", { name: "Voice note" }).click();
  await page.getByRole("button", { name: "Record a voice note" }).click();
  await page.waitForTimeout(2200);
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.getByLabel("Your recording")).toBeVisible();
  await page.getByLabel("Title (optional)").fill("Reminder");
  await page.getByRole("button", { name: "Save note" }).click();
  const voice = notes.getByRole("listitem", { name: "Reminder" });
  await expect(voice.getByLabel("Recording: Reminder")).toBeVisible();
  const src = await voice.getByLabel("Recording: Reminder").getAttribute("src");
  const audio = await page.request.get(src!);
  expect(audio.status()).toBe(200);
  expect(audio.headers()["content-type"]).toMatch(/^audio\//);
  expect((await audio.body()).length).toBeGreaterThan(1000);

  // Delete the voice note.
  await voice.getByRole("button", { name: "Delete: Reminder" }).click();
  await voice.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(notes.getByRole("listitem", { name: "Reminder" })).toHaveCount(0);
  await expect(notes.getByRole("listitem")).toHaveCount(1);
});

test("signing out returns to the sign-in page", async () => {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/history");
  await expect(page).toHaveURL(/\/sign-in$/);
});
