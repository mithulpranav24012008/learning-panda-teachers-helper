import { appDb } from "./app-db";
import { TeacherProfile, profileDefaults, subjectsFor } from "./profile-schema";
import { loadCatalog } from "./syllabus/catalog";
import { uiOf, type UiLang } from "./ui-text";
import { booksForLanguage } from "./syllabus/editions";
import { chapterTopics } from "./syllabus/topics";

/** The teacher's saved profile, or null if they have not been asked yet. */
export function getProfile(teacherId: string): TeacherProfile | null {
  const row = appDb().prepare("SELECT profile FROM teachers WHERE id = ?").get(teacherId) as { profile: string | null } | undefined;
  if (!row?.profile) return null;
  const parsed = TeacherProfile.safeParse(JSON.parse(row.profile));
  return parsed.success ? parsed.data : null;
}

/** Subjects that are not in the books for that class (empty when all are valid). */
export function unknownSubjects(profile: TeacherProfile): string[] {
  let catalog: ReturnType<typeof loadCatalog>;
  try {
    catalog = loadCatalog();
  } catch {
    return []; // index not built: nothing to check against
  }
  return profile.subjects.filter((s) => {
    const [cls, name] = [s.slice(0, 2) as "10" | "12", s.slice(3)];
    return !catalog[cls]?.some((x) => x.name === name);
  });
}

export function saveProfile(teacherId: string, profile: TeacherProfile): boolean {
  const clean: TeacherProfile = { ...profile, classes: [...new Set(profile.classes)].sort(), subjects: [...new Set(profile.subjects)] };
  return appDb().prepare("UPDATE teachers SET profile = ? WHERE id = ?").run(JSON.stringify(clean), teacherId).changes > 0;
}

/** Starting values for the class planner. */
export function plannerDefaults(teacherId: string) {
  const profile = getProfile(teacherId);
  return { ...profileDefaults(profile), mySubjects: { "10": subjectsFor(profile, 10), "12": subjectsFor(profile, 12) } };
}

export interface ChapterGroup {
  label: string;
  medium: string;
  chapters: { key: string; title: string }[];
}

/** The chapters of the teacher's own subjects, one group per book in the teacher's language (for the homework and test pickers). */
export function teacherChapterGroups(teacherId: string): ChapterGroup[] {
  const profile = getProfile(teacherId);
  if (!profile) return [];
  const catalog = loadCatalog();
  return profile.subjects.flatMap((pair) => {
    const cls = pair.slice(0, 2) as "10" | "12";
    const name = pair.slice(3);
    const subject = catalog[cls]?.find((s) => s.name === name);
    if (!subject) return [];
    return booksForLanguage(subject.books, profile.language).map((b) => ({
      label: `Class ${cls} · ${name}${b.title !== name ? ` · ${b.title}` : ""}${b.medium === "hi" ? " (हिन्दी)" : b.medium === "ur" ? " (اردو)" : ""}`,
      medium: b.medium,
      chapters: b.chapters.map((c) => ({ key: `${b.book_code}:${c.chapter}`, title: `${c.chapter}. ${c.title}` })),
    }));
  });
}

/** The teacher's saved language as an interface language (English when none is saved or it is "both"). */
export function teacherLang(teacherId: string): UiLang {
  return uiOf(getProfile(teacherId)?.language);
}

/** The kit language picked on the sign-in page, kept until the first-sign-in question uses it. */
export const LANG_COOKIE = "ptc_lang";

export function signInLanguage(value: string | undefined): "en" | "hi" | "ta" | "both" | undefined {
  return value === "en" || value === "hi" || value === "ta" || value === "both" ? value : undefined;
}

/** A suggestion for the planner's topic box: a whole chapter, or one of its numbered topics or subtopics. */
export interface TopicOption {
  cls: 10 | 12;
  /** "book_code:chapter" */
  chapter: string;
  /** The topic's number ("11.4"); absent for the whole chapter. */
  topic?: string;
  /** What goes in the box, e.g. "Ohm's Law". */
  value: string;
  /** Shown beside it in the list, e.g. "11.4 · Electricity". */
  hint: string;
}

/** Every chapter and numbered topic of the teacher's subjects, in their language's edition. */
export function teacherTopicOptions(teacherId: string): TopicOption[] {
  const out: TopicOption[] = [];
  for (const g of teacherChapterGroups(teacherId)) {
    for (const c of g.chapters) {
      const cls = (c.key.startsWith("l") ? 12 : 10) as 10 | 12;
      const title = c.title.replace(/^\d+\.\s*/, "");
      out.push({ cls, chapter: c.key, value: title, hint: `${g.label.replace(/^Class \d+ · /, "")} · ${c.title.split(".")[0]}` });
      for (const t of chapterTopics(c.key)) out.push({ cls, chapter: c.key, topic: t.id, value: t.title, hint: `${t.id} · ${title}` });
    }
  }
  return out;
}
