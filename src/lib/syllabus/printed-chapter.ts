/**
 * Class 12 Part II science and maths books carry on the chapter numbering of Part I, but the app
 * numbers each book's chapters from 1. These offsets turn the app's number into the printed one
 * (Physics Part II chapter 1 is printed as chapter 9).
 */
const PRINTED_OFFSET: Record<string, number> = {
  lemh2: 6, // Mathematics Part II starts at chapter 7, Integrals
  lhmh2: 6,
  leph2: 8, // Physics Part II starts at chapter 9, Ray Optics
  lhph2: 8,
  lech2: 5, // Chemistry Part II starts at chapter 6, Haloalkanes and Haloarenes
  lhch2: 5,
};

/** The chapter number as printed in the book. */
export function printedChapter(bookCode: string, chapter: number): number;
export function printedChapter(bookCode: string, chapter: number | null): number | null;
export function printedChapter(bookCode: string, chapter: number | null): number | null {
  return chapter == null ? null : chapter + (PRINTED_OFFSET[bookCode] ?? 0);
}
