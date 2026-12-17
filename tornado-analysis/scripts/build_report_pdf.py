"""
build_report_pdf.py -- the same report as build_report.py (same text, same
figures), laid out with the course template's exact settings and printed to
PDF with headless Chromium, for when Word cannot be scripted.

Template settings reproduced (from the template's styles.xml):
  US Letter, 1-inch margins; body Arial 11 pt single-spaced, 4 pt after each
  paragraph; Title Arial 16 pt bold; Heading 1 Arial 13 pt bold, 12 pt before /
  4 pt after; figure box 3.3 in wide floated right (text wraps), caption 10 pt
  with "Figure n." in bold; page number centred in the footer, 9 pt;
  References + Acknowledgments + AI statement start on page 3.

    .venv/bin/python scripts/build_report_pdf.py TEMPLATE.docx submission/
    node scripts/print_pdf.mjs submission/report.html submission/Haq_Asrar_Report.pdf
"""
import base64, html, os, re, runpy, sys

TEMPLATE, OUT = sys.argv[1], sys.argv[2]
sys.argv = [os.path.join(os.path.dirname(__file__), "build_report.py"), TEMPLATE, OUT]
T = runpy.run_path(sys.argv[0])            # text constants (also refreshes the .docx)

TOKEN = re.compile(r"(\*\*.+?\*\*|\*.+?\*|_\{.+?\}|\^\{.+?\})")
URL = re.compile(r"(https?://[^\s]+?)(\.?)(?=\s|$)")


def md(text):
    out = []
    for part in TOKEN.split(text):
        if not part:
            continue
        if part.startswith("**"):
            out.append(f"<b>{html.escape(part[2:-2])}</b>")
        elif part.startswith("*"):
            out.append(f"<i>{html.escape(part[1:-1])}</i>")
        elif part.startswith("_{"):
            out.append(f"<sub>{html.escape(part[2:-1])}</sub>")
        elif part.startswith("^{"):
            out.append(f"<sup>{html.escape(part[2:-1])}</sup>")
        else:
            out.append(URL.sub(r'<a href="\1">\1</a>\2', html.escape(part)))
    return "".join(out)


def fig(n, path, caption):
    b64 = base64.b64encode(open(path, "rb").read()).decode()
    return (f'<figure><img src="data:image/png;base64,{b64}" alt="Figure {n}">'
            f'<figcaption><b>Figure {n}.</b> {html.escape(caption)}</figcaption></figure>')


P = lambda t, cls="": f'<p{f" class={cls!r}" if cls else ""}>{md(t)}</p>'
R = T["RESULTS"]
body = [
    f'<h1 class="title">{html.escape(T["TITLE"])}</h1>',
    f'<p class="byline">{html.escape(T["BYLINE"])}</p>',
    "<h2>Science question and why I care</h2>", *[P(t) for t in T["QUESTION"]],
    "<h2>Data and Methods</h2>", *[P(t) for t in T["DATA"]],
    "<h2>Results</h2>",
    fig(1, os.path.join(OUT, "figure1.png"), T["CAP1"]),
    P(R[0]), P(R[1]), P(R[2], "eq"), P(R[3]),
    fig(2, os.path.join(OUT, "figure2.png"), T["CAP2"]),
    P(R[4]), P(R[5]),
    "<h2>Conclusion</h2>", *[P(t) for t in T["CONCLUSION"]],
    '<h2 class="newpage">References</h2>', *[P(t, "ref") for t in T["REFERENCES"]],
    "<h2>Acknowledgments</h2>", P(T["ACK"]),
    "<h2>AI statement</h2>", P(T["AI"]),
]

CSS = """
@page { size: Letter; margin: 1in; }
html { -webkit-print-color-adjust: exact; }
body { margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 11pt; line-height: 1.15; color: #000; }
p { margin: 0 0 4pt 0; }
h1.title { font-size: 16pt; font-weight: bold; margin: 0 0 4pt 0; line-height: 1.15; }
p.byline { font-style: italic; }
h2 { font-size: 13pt; font-weight: bold; margin: 12pt 0 4pt 0; line-height: 1.15; break-after: avoid; }
h2.newpage { break-before: page; margin-top: 0; }
p.eq { margin-left: 18pt; }
p.ref { padding-left: 18pt; text-indent: -18pt; }
figure { float: right; width: 3.3in; margin: 3pt 0 6pt 11pt; break-inside: avoid; }
figure img { width: 3.3in; display: block; }
figcaption { font-size: 10pt; line-height: 1.15; margin-top: 2pt; }
a { color: #000; text-decoration: none; }
sub, sup { font-size: 70%; line-height: 0; }
"""
doc = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>{html.escape(T["TITLE"])}</title><style>{CSS}</style></head>
<body>{"".join(body)}</body></html>"""
out = os.path.join(OUT, "report.html")
open(out, "w").write(doc)
print("wrote", out)
