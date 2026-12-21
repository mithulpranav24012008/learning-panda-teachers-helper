"""Split a PDF into pieces of at most MAX_PAGES pages and about MAX_BYTES bytes, for sending to Gemini.

Usage: python3 -I split_pdf.py IN.pdf OUT_DIR [max_pages] [max_bytes]
Prints JSON: [{"file": ..., "first_page": 1, "pages": 10}, ...] (first_page counts from 1).
"""
import json, os, sys
from pypdf import PdfReader, PdfWriter

src, out = sys.argv[1], sys.argv[2]
max_pages = int(sys.argv[3]) if len(sys.argv) > 3 else 10
max_bytes = int(float(sys.argv[4])) if len(sys.argv) > 4 else 14_000_000
os.makedirs(out, exist_ok=True)
reader = PdfReader(src)
n = len(reader.pages)
per = max(1, min(max_pages, int(max_bytes // max(1, os.path.getsize(src) / n))))
pieces, start = [], 0
while start < n:
    size = per
    while True:
        w = PdfWriter()
        for i in range(start, min(n, start + size)):
            w.add_page(reader.pages[i])
        path = os.path.join(out, f"p{start + 1:03d}.pdf")
        with open(path, "wb") as fh:
            w.write(fh)
        if os.path.getsize(path) <= max_bytes or size == 1:
            break
        size = max(1, size // 2)
    count = min(n, start + size) - start
    pieces.append({"file": path, "first_page": start + 1, "pages": count})
    start += count
print(json.dumps(pieces))
