"""Write the answer-writing task files from the questions index.

data/answers/tasks/<book>.jsonl         one line per question (text, PDF page, book solution for examples)
data/answers/tasks/<book>.printed-answers.txt   the book's printed answers, where it has them
data/answers/chunks/<book>-<n>.jsonl    the same, in chunks of up to 80 for one writer each

Answers are written into data/answers/out/<chunk>.jsonl (see data/answers/INSTRUCTIONS.md)
and loaded with `npm run questions:import`.
Usage: python3 -I scripts/questions/export-tasks.py
"""
import collections, glob, json, os, sqlite3

ROOT = os.getcwd()
REPO = os.path.abspath(os.path.join(ROOT, "..", "ncert-cbse-10-12"))
q = sqlite3.connect(os.path.join(ROOT, "data", "index", "fts.sqlite"))
q.row_factory = sqlite3.Row
os.makedirs("data/answers/tasks", exist_ok=True)
os.makedirs("data/answers/chunks", exist_ok=True)
by = collections.defaultdict(list)
for r in q.execute("select * from questions order by book_code, chapter, kind desc, rowid"):
    by[r["book_code"]].append(r)
chunks = []
for code, rs in by.items():
    lang = "hi" if rs[0]["medium"] in ("hi", "sa") else "en"
    rows = []
    for r in rs:
        pdf = os.path.abspath("data/extra-raw/jcfr1.pdf") if code == "jcfr1" else f"{REPO}/raw/{code}/{code}{r['chapter']:02d}.pdf"
        rows.append(json.dumps({"id": r["id"], "kind": r["kind"], "language": lang, "subject": r["subject"], "class": r["class"],
            "chapter": r["chapter"], "chapter_title": r["chapter_title"], "exercise": r["exercise"], "number": r["number"],
            "pdf": pdf, "page": r["page"], "question": r["text"], "book_solution": r["book_solution"]}, ensure_ascii=False) + "\n")
    open(f"data/answers/tasks/{code}.jsonl", "w", encoding="utf-8").writelines(rows)
    ans = q.execute("select text from chunks where book_code=? and part='answers' order by id", (code,)).fetchall()
    if ans:
        open(f"data/answers/tasks/{code}.printed-answers.txt", "w", encoding="utf-8").write("\n".join(a[0] for a in ans))
    for k in range(0, len(rows), 80):
        name = f"{code}-{k // 80 + 1}"
        open(f"data/answers/chunks/{name}.jsonl", "w", encoding="utf-8").writelines(rows[k:k + 80])
        chunks.append((name, code, len(rows[k:k + 80])))
json.dump(chunks, open("data/answers/chunks/_list.json", "w"), indent=0)
print(f"{len(by)} books, {sum(c[2] for c in chunks)} questions, {len(chunks)} chunks")
