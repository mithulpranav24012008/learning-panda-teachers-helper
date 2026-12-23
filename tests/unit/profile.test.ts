import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ptc-profile-test-"));
process.env.APP_DATA_DIR = tmp; // the generated sign-in secret goes here

const { TeacherProfile, profileDefaults, subjectsFor } = await import("@/lib/profile-schema");
const { getProfile, saveProfile, plannerDefaults } = await import("@/lib/profile");
const { createTeacherSession } = await import("@/lib/auth/session");

describe("teacher profile", () => {
  it("needs a class, a subject in a chosen class, and a language", async () => {
    expect(TeacherProfile.safeParse({ classes: [10], subjects: ["10:Science"], language: "en" }).success).toBe(true);
    expect(TeacherProfile.safeParse({ classes: [], subjects: ["10:Science"], language: "en" }).success).toBe(false);
    expect(TeacherProfile.safeParse({ classes: [10], subjects: [], language: "en" }).success).toBe(false);
    expect(TeacherProfile.safeParse({ classes: [10], subjects: ["12:Physics"], language: "en" }).success).toBe(false);
    expect(TeacherProfile.safeParse({ classes: [11], subjects: ["10:Science"], language: "en" }).success).toBe(false);
    expect(TeacherProfile.safeParse({ classes: [10], subjects: ["Science"], language: "en" }).success).toBe(false);
    expect(TeacherProfile.safeParse({ classes: [10], subjects: ["10:Science"], language: "fr" }).success).toBe(false);
  });

  it("gives defaults: first class, their subject there if just one, their language", async () => {
    const p = { classes: [10, 12] as (10 | 12)[], subjects: ["10:Science", "12:Physics", "12:Chemistry"], language: "hi" as const };
    expect(subjectsFor(p, 12)).toEqual(["Physics", "Chemistry"]);
    expect(profileDefaults(p)).toEqual({ cls: 10, subject: "Science", language: "hi" });
    expect(profileDefaults({ ...p, classes: [12], subjects: ["12:Physics", "12:Chemistry"] })).toEqual({ cls: 12, subject: "", language: "hi" });
    expect(profileDefaults(null)).toEqual({ cls: 10, subject: "", language: "en" });
  });

  it("is saved per teacher, and missing until answered", async () => {
    const t = await createTeacherSession("Mrs. Rao", "device-aaaaaaaaaaaaaaaaaaaa");
    const other = await createTeacherSession("Mr. Sen", "device-bbbbbbbbbbbbbbbbbbbb");
    expect(await getProfile(t.id)).toBeNull();
    expect(await saveProfile(t.id, { classes: [12, 10, 10], subjects: ["12:Physics", "12:Physics"], language: "both" })).toBe(true);
    expect(await getProfile(t.id)).toEqual({ classes: [10, 12], subjects: ["12:Physics"], language: "both" });
    expect(await getProfile(other.id)).toBeNull();
    expect(await plannerDefaults(t.id)).toMatchObject({ cls: 10, subject: "", mySubjects: { "10": [], "12": ["Physics"] } });
  });
});

describe("examples from the teacher's subjects", async () => {
  const { subjectExamples, chapterPlaceholder } = await import("@/components/subject-examples");
  const groups = [
    { medium: "en", options: ["The Last Lesson", "Lost Spring", "Deep Water", "The Rattrap", "Indigo"].map((title, i) => ({ key: `lefl1:${i + 1}`, cls: 12 as const, subject: "English", title, altTitle: null })) },
    { medium: "en", options: ["Electric Charges and Fields", "Electrostatic Potential", "Current Electricity"].map((title, i) => ({ key: `leph1:${i + 1}`, cls: 12 as const, subject: "Physics", title, altTitle: `हिन्दी ${i + 1}` })) },
  ];

  it("come from the teacher's chapters, take subjects in turn and vary the request", async () => {
    const ex = subjectExamples(groups, "en");
    expect(ex).toHaveLength(5);
    expect(ex[0]).toMatchObject({ label: "Summarise Lost Spring", subject: "English", chapterKey: "lefl1:2" });
    expect(ex[1]).toMatchObject({ label: "5-mark questions on Electrostatic Potential", subject: "Physics" });
    expect(new Set(ex.map((e) => e.label.split(" ")[0])).size).toBeGreaterThan(2);
    expect(subjectExamples([], "en")).toEqual([]);
  });

  it("use Hindi phrasing and the Hindi edition's title in the Hindi interface", async () => {
    const ex = subjectExamples(groups, "hi");
    expect(ex[1].label).toBe("हिन्दी 2 पर 5 अंक के प्रश्न");
    expect(chapterPlaceholder("Deep Water", "English", "en")).toBe('A topic or question, e.g. "Summarise Deep Water" or "5-mark questions on Deep Water"');
  });
});
