# Writing answers to NCERT book questions

You write step-by-step answers to the questions in ONE chunk file and save them to ONE output file. A teacher uses these answers in class, so they must be correct, complete and clear.

## Files (paths are relative to the project folder you are given)

- Input: `data/answers/chunks/<CHUNK>.jsonl`, one question per line, with:
  `id`, `kind` ("exercise" or "example"), `language` ("en" or "hi"), `subject`, `class`, `chapter`, `chapter_title`, `exercise`, `number`, `pdf` (absolute path of the chapter PDF), `page` (page in that PDF, counting from 1), `question` (text extracted from the PDF), `book_solution` (worked examples only: the book's own solution).
- The book's printed answers, if it has them: `data/answers/tasks/<BOOK>.printed-answers.txt` (`<BOOK>` is the part of the id before the first "-"). Extracted text; find this chapter and question in it.
- Output: `data/answers/out/<CHUNK>.jsonl`. Create it; one JSON object per line, one line per input question, in the same order.

## Read the chapter first (required)

Before answering, extract the text of the chapter PDF(s) your questions come from (`python3 -c "from pypdf import PdfReader; ..."`; page images may not render). Every answer must be checked against that text: facts, terms, names, numbers, the chapter's own definitions. Do not answer from memory alone. The chapter text is also available, already extracted (and readable for Hindi books whose PDF font is garbled), at `../ncert-cbse-10-12/cbse/class-<class>/*/<BOOK>-*/ch<NN>/content.md` (two-digit chapter number); find it with `ls -d ../ncert-cbse-10-12/cbse/class-*/*/<BOOK>-*/ch<NN>`. Use it whenever the PDF text is garbled. If neither can be read, write the answer anyway but mark it "needs_review" with the reason in `note`.

## For each question

1. Read the `question`. The extracted text sometimes loses symbols (powers, fractions, square roots, Greek letters), tables or figures, or runs two questions together. If anything needed is missing or unclear, open the page with the Read tool: `Read(file_path=<pdf>, pages="<page>")`, and the next page if the question continues. Solve the question as printed on the page.
2. Write the answer:
   - `steps`: a list of parts. A question with parts (i), (ii) or (a), (b) gets one entry per part with `part` set to its label (short, under 40 characters, e.g. "(ii)" or "Q3 (b)"); otherwise one entry with `part` "". Each entry's `lines` are short steps a teacher can write on the board: what is given, the formula or idea (named), the substitution, the working, the result with units. For explanation questions (history, economics, literature, biology…), the lines are the points a full-marks answer needs, in the chapter's own terms. For multiple-choice, give the correct option and why.
   - `final_answer`: the answer to each part, briefly, e.g. "(i) 4, -2  (ii) 1/2, 1/2", or one or two sentences for a long answer.
   - Write in the question's `language`: "en" clear Indian English; "hi" natural Hindi in Devanagari with NCERT Hindi-medium terms.
   - Formulas in plain text: x^2, sqrt(15), 1/2, H2O, ->, ohm or Ω.
   - Worked examples (`kind` "example"): explain the book's solution step by step, filling in steps the book skips.
3. Check it before saving:
   - Numbers: work them out again with Python (`python3 -c "..."`) when there is any arithmetic beyond the trivial.
   - Compare with the book's answer where there is one: the printed answers file (exercises) or `book_solution` (examples).
   - `status`: "matches_book" if the book has an answer for it and yours matches (equivalent forms count: 0.5 = 1/2, rounding); "verified" only if the book prints no answer and you checked your answer against the chapter text you extracted (and recomputed any numbers); "needs_review" if you could not read the question properly or are not sure — then say why in `note`.
   - `note`: "" normally; for "needs_review", what is uncertain. If your answer differs from the book's printed answer and you are confident the book is wrong, use "needs_review" and explain.

## Saving

Other agents work in parallel: any helper script or temporary file you create must have the CHUNK name in its file name (e.g. `/tmp/lebo1-1-batch.py`), and never run a script you did not write.


Append answers in batches of about 10 with a small Python script, so the JSON is always valid:

```
python3 - <<'PY'
import json
rows = [ {"id": "...", "language": "en", "steps": [{"part": "", "lines": ["...", "..."]}], "final_answer": "...", "status": "verified", "note": ""}, ... ]
with open("data/answers/out/<CHUNK>.jsonl", "a", encoding="utf-8") as f:
    for r in rows: f.write(json.dumps(r, ensure_ascii=False) + "\n")
PY
```

Before you start, if the output file already has lines, skip the ids already in it (you may be resuming).

When every question in the chunk has a line, check with:
`python3 -c "import json;i=[json.loads(l)['id'] for l in open('data/answers/chunks/<CHUNK>.jsonl')];o=[json.loads(l)['id'] for l in open('data/answers/out/<CHUNK>.jsonl')];print(len(i),len(o),set(i)-set(o))"`

Do not edit any other file. Final report: how many answers, how many of each status, and the ids marked "needs_review" with one line each on why.
