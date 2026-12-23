import { printedChapter } from "./syllabus/printed-chapter";
import { changed, one } from "./db";
import { TeacherProfile, profileDefaults, subjectsFor } from "./profile-schema";
import { loadCatalog } from "./syllabus/catalog";
import { uiOf, type UiLang } from "./ui-text";
import { booksForLanguage } from "./syllabus/editions";

/** The teacher's saved profile, or null if they have not been asked yet. */
export async function getProfile(teacherId: string): Promise<TeacherProfile | null> {
  const row = await one<{ profile: string | null }>("SELECT profile FROM teachers WHERE id = $1", [teacherId]);
  if (!row?.profile) return null;
  const parsed = TeacherProfile.safeParse(JSON.parse(row.profile));
  return parsed.success ? parsed.data : null;
}

/** Subjects that are not in the books for that class (empty when all are valid). */
export async function unknownSubjects(profile: TeacherProfile): Promise<string[]> {
  let catalog: Awaited<ReturnType<typeof loadCatalog>>;
  try {
    catalog = await loadCatalog();
  } catch {
    return []; // index not built: nothing to check against
  }
  return profile.subjects.filter((s) => {
    const [cls, name] = [s.slice(0, 2) as "10" | "12", s.slice(3)];
    return !catalog[cls]?.some((x) => x.name === name);
  });
}

export async function saveProfile(teacherId: string, profile: TeacherProfile): Promise<boolean> {
  const clean: TeacherProfile = { ...profile, classes: [...new Set(profile.classes)].sort(), subjects: [...new Set(profile.subjects)] };
  return (await changed("UPDATE teachers SET profile = $1 WHERE id = $2 RETURNING 1", [JSON.stringify(clean), teacherId])) > 0;
}

/** Starting values for the class planner. */
export async function plannerDefaults(teacherId: string) {
  const profile = await getProfile(teacherId);
  return { ...profileDefaults(profile), mySubjects: { "10": subjectsFor(profile, 10), "12": subjectsFor(profile, 12) } };
}

export interface ChapterGroup {
  label: string;
  medium: string;
  chapters: { key: string; title: string }[];
}

/** The chapters of the teacher's own subjects, one group per book in the teacher's language (for the homework and test pickers). */
export async function teacherChapterGroups(teacherId: string): Promise<ChapterGroup[]> {
  const profile = await getProfile(teacherId);
  if (!profile) return [];
  const catalog = await loadCatalog();
  return profile.subjects.flatMap((pair) => {
    const cls = pair.slice(0, 2) as "10" | "12";
    const name = pair.slice(3);
    const subject = catalog[cls]?.find((s) => s.name === name);
    if (!subject) return [];
    return booksForLanguage(subject.books, profile.language).map((b) => ({
      label: `Class ${cls} · ${name}${b.title !== name ? ` · ${b.title}` : ""}${b.medium === "hi" ? " (हिन्दी)" : b.medium === "ur" ? " (اردو)" : ""}`,
      medium: b.medium,
      chapters: b.chapters.map((c) => ({ key: `${b.book_code}:${c.chapter}`, title: `${printedChapter(b.book_code, c.chapter)}. ${c.title}` })),
    }));
  });
}

/** The teacher's saved language as an interface language (English when none is saved or it is "both"). */
export async function teacherLang(teacherId: string): Promise<UiLang> {
  return uiOf((await getProfile(teacherId))?.language);
}

/** The kit language picked on the sign-in page, kept until the first-sign-in question uses it. */
export const LANG_COOKIE = "ptc_lang";

export function signInLanguage(value: string | undefined): "en" | "hi" | "ta" | "both" | undefined {
  return value === "en" || value === "hi" || value === "ta" || value === "both" ? value : undefined;
}
