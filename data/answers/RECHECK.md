# Re-checking written answers against the chapter text

Some answer files were written before the rule "read the chapter text first" (see INSTRUCTIONS.md). Re-checks of such files found invented details, misquoted lines and wrong options. Your job: check every answer in ONE file against the book and fix what is wrong.

## Files (paths relative to the project folder)

- Answers: `data/answers/out/<CHUNK>.jsonl` (one JSON object per answer: id, language, steps[{part, lines}], final_answer, status, note). Some objects may span several lines; read the file with `json.JSONDecoder().raw_decode` in a loop.
- Questions: `data/answers/chunks/<CHUNK>.jsonl` (question text, chapter, exercise, number, pdf, page, book_solution).
- The book's printed answers, if any: `data/answers/tasks/<BOOK>.printed-answers.txt` (<BOOK> = part of CHUNK before the "-").
- Chapter text: `content.md` in `ls -d ../ncert-cbse-10-12/cbse/class-*/*/<BOOK>-*/ch<NN>` (two-digit chapter), or the chapter PDF (`pdf` field) with python3 + pypdf. Read the chapter text of every chapter your questions come from before checking.
- Ids listed in `data/answers/exclude.json` are not questions or are repeats: skip them (leave their lines as they are).

## For each answer

1. Compare it with the chapter text and, where there is one, the printed answer or the worked example's `book_solution`:
   - facts, names, dates, terms, definitions and quotations must be what the chapter says; remove anything the chapter does not support unless it is plainly standard and needed (then say so in `note`);
   - the correct option for multiple-choice and true/false;
   - numbers: recompute with Python (`python3 -c ...`) and compare with the printed answer;
   - the answer must answer the question as printed (all parts).
2. Fix what is wrong or missing. Keep the same JSON shape and language (Hindi answers stay in natural Hindi). Keep part labels short (under 40 characters).
3. Status:
   - "matches_book" only if the book itself prints the answer (printed-answers file or `book_solution`) and the answer matches it;
   - "verified" if it now agrees with the chapter text (and recomputed numbers); open-ended or opinion questions count as verified when the sample answer fits the chapter;
   - "needs_review" with a `note` saying what is uncertain, if the chapter does not settle it or the book is wrong.
   - `note` is "" for a normal verified or matches_book answer.

## Saving

Rewrite the whole file once at the end with a Python script whose file name contains the CHUNK name (other agents run in parallel; never run a script you did not write). One JSON object per line, same order, every id kept. Before writing, make a backup copy of the original file in `/private/tmp/claude-501/s/516204381325/scratchpad/` named `<CHUNK>-before-recheck.jsonl`.

Do not edit any other file and do not call any AI service or API.

Report: how many answers you changed (ids and a few words on each real error found), and the final status counts.
