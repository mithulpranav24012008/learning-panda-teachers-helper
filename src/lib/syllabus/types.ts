export type Medium = "en" | "hi" | "sa" | "ur" | "fr";
export type PartKind = "chapter" | "answers" | "appendix";
export type TextQuality = "ok" | "ocr_vision" | "ocr_tesseract";

/** One chunk as it appears in the source data repo (chunks.jsonl). */
export interface RawChunk {
  id: string;
  board: string;
  class: number;
  subject: string;
  book_code: string;
  book_title: string;
  medium: string;
  part: string;
  chapter: number | null;
  chapter_title: string | null;
  section: string | null;
  page_start: number | null;
  page_end: number | null;
  text_quality: string;
  source_url: string;
  text: string;
}

/** One retrieval chunk in this project's own format. */
export interface Chunk {
  id: string;
  book_code: string;
  book_title: string;
  class: number;
  subject: string;
  medium: Medium;
  part: PartKind;
  part_key: string;
  chapter: number | null;
  chapter_title: string;
  section: string;
  page_start: number | null;
  page_end: number | null;
  quality: TextQuality;
  source_url: string;
  /** Text including the overlap carried over from the previous chunk. */
  text: string;
  /** Number of leading characters of `text` that repeat the previous chunk. */
  overlap_chars: number;
  tokens: number;
  pair_book_code: string | null;
}

export interface ChapterEntry {
  part: PartKind;
  part_key: string;
  chapter: number | null;
  title: string;
  /** Title of the same chapter in the paired-language book, if any. */
  pair_title: string | null;
  chunk_count: number;
  quality: TextQuality;
}

export interface BookEntry {
  book_code: string;
  title: string;
  class: number;
  subject: string;
  medium: Medium;
  pair_book_code: string | null;
  chapters: ChapterEntry[];
}
