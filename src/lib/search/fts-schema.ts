/**
 * FTS5 tokenizer settings shared by the index builder and the query side.
 * `categories` adds combining marks (M*) to token characters, so Devanagari vowel signs
 * (matras) stay inside words instead of splitting them. Diacritics are kept as written.
 */
export const FTS_TOKENIZER = "unicode61 remove_diacritics 0 categories 'L* N* M* Co'";
