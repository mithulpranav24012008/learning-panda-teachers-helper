import type { Medium, PartKind, TextQuality } from "../syllabus/types";

export interface SearchFilters {
  classes?: number[];
  subjects?: string[];
  media?: Medium[];
  book_codes?: string[];
  /** Restrict to one chapter (with book_codes). */
  chapter?: number;
  /** Include Urdu-medium books even without an Urdu filter (e.g. the question is in Urdu). */
  includeUrdu?: boolean;
}

/** A chunk returned by search, without its full text unless asked for. */
export interface SearchHit {
  id: string;
  book_code: string;
  class: number;
  subject: string;
  medium: Medium;
  part: PartKind;
  chapter: number | null;
  chapter_title: string;
  section: string | null;
  page_start: number | null;
  page_end: number | null;
  quality: TextQuality;
  pair_book_code: string | null;
  text?: string;
  /** Fused score (higher is better). */
  score: number;
  /** Rank in each retriever, 1-based, when it found this chunk. */
  ranks: { keyword?: number; vector?: number };
}
