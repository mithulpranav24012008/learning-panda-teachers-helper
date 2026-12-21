"""Convert CBSE's French textbook for Class 10, "Entre Jeunes" (© CBSE), into the data-repo book format.

NCERT publishes no French book; CBSE prescribes its own, free on cbseacademic.nic.in. This script downloads
the PDF (once) and writes data/extra-books/cbse/class-10/french/jcfr1-entre-jeunes-x/:
  book.json                     book metadata
  chNN/chunks.jsonl             one raw chunk per page of lesson NN (1-12)
  zz-appendix-1/chunks.jsonl    the four "Bilan" reviews and self-evaluations
  zz-appendix-2/chunks.jsonl    "Bilan grammatical" and conjugation tables
  zz-appendix-3/chunks.jsonl    glossary
Page numbers are positions in the PDF (printed page + 8), so #page=N opens the cited page.

Usage: python3 -I scripts/ingest/cbse_french.py
"""
import json, os, re, subprocess, sys
from pypdf import PdfReader

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
URL = "https://cbseacademic.nic.in/web_material/doc/languages/Entre_Jeunes_class%20X.pdf"
RAW = os.path.join(ROOT, "data", "extra-raw", "jcfr1.pdf")
OUT = os.path.join(ROOT, "data", "extra-books", "cbse", "class-10", "french", "jcfr1-entre-jeunes-x")
CODE, TITLE = "jcfr1", "Entre Jeunes (Class X)"

def download():
    if os.path.exists(RAW) and open(RAW, "rb").read(4) == b"%PDF":
        return
    os.makedirs(os.path.dirname(RAW), exist_ok=True)
    subprocess.run(["/usr/bin/curl", "-sSf", "-A", "Mozilla/5.0", "--max-time", "600", "-o", RAW, URL], check=True)
    if open(RAW, "rb").read(4) != b"%PDF":
        sys.exit("download did not return a PDF")

# Running header: "<lesson title> <n>LEÇON <page in words><page>" or "<n>BILAN …", "Auto-évaluation …",
# "Bilan Grammatical …", "Conjugaisons …", "Glossaire …".
LESSON = re.compile(r"^(?P<title>.+?)\s*(?P<n>\d{1,2})LEÇON\s+[a-zàâçéèêëîïôûùüÿœ\- ]+?\s*\d{1,3}\s*")
OTHER = re.compile(r"^(?P<kind>\d?BILAN|Auto-évaluation|Bilan Grammatical|Conjugaisons|Glossaire|Carte de France)\s+[a-zàâçéèêëîïôûùüÿœ\- ]+?\s*\d{1,3}\s*")

def main():
    download()
    reader = PdfReader(RAW)
    parts = {}  # key -> {"title", "chapter", "part", "pages": [(pdf_page, text)]}
    titles = {}
    for i, page in enumerate(reader.pages):
        text = re.sub(r"[ \t]+", " ", page.extract_text() or "").strip()
        flat = re.sub(r"\s+", " ", text)
        m = LESSON.match(flat)
        if m:
            n = int(m.group("n"))
            key, part, chapter = f"ch{n:02d}", "chapter", n
            titles[key] = m.group("title").strip()
            body = flat[m.end():]
        else:
            o = OTHER.match(flat)
            if not o:
                continue  # cover, constitution, foreword, contents, back cover
            kind = o.group("kind").lower()
            body = flat[o.end():]
            if "bilan grammatical" in kind or "conjugaisons" in kind:
                key, titles[key] = "zz-appendix-2", "Bilan grammatical et conjugaisons"
            elif "glossaire" in kind:
                key, titles[key] = "zz-appendix-3", "Glossaire"
            elif "carte" in kind:
                continue
            else:
                key, titles[key] = "zz-appendix-1", "Bilans et auto-évaluations"
            part, chapter = "appendix", None
        if len(body) < 20:
            continue
        parts.setdefault(key, {"part": part, "chapter": chapter, "pages": []})["pages"].append((i + 1, body))

    os.makedirs(OUT, exist_ok=True)
    toc = []
    for key in sorted(parts):
        p = parts[key]
        d = os.path.join(OUT, key)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "chunks.jsonl"), "w", encoding="utf-8") as fh:
            for j, (pg, body) in enumerate(p["pages"], 1):
                fh.write(json.dumps({
                    "id": f"c10-{CODE}-{key}-{j:03d}", "board": "CBSE", "publisher": "CBSE", "class": 10,
                    "subject": "French", "book_code": CODE, "book_title": TITLE, "medium": "french",
                    "part": p["part"], "chapter": p["chapter"], "chapter_title": titles[key], "section": None,
                    "page_start": pg, "page_end": pg, "text_quality": "ok", "source_url": f"{URL}#page={pg}",
                    "text": body,
                }, ensure_ascii=False) + "\n")
        toc.append({"part": key, "title": titles[key], "pages": [p["pages"][0][0], p["pages"][-1][0]], "chunks": len(p["pages"])})
    with open(os.path.join(OUT, "book.json"), "w", encoding="utf-8") as fh:
        json.dump({"book_code": CODE, "title": TITLE, "class": 10, "subject": "French", "medium": "french",
                   "publisher": "CBSE", "source_url": URL, "toc": toc}, fh, ensure_ascii=False, indent=1)
    for t in toc:
        print(f"  {t['part']}: {t['title']} (PDF pages {t['pages'][0]}-{t['pages'][1]}, {t['chunks']} pages)")

if __name__ == "__main__":
    main()
