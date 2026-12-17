"""
build_report.py -- fills the course's Option 1 Word template with the report
text and the two figures made by the notebook, so the template's own styles,
margins, fonts, floating figure boxes and page-number footer are kept as is.

    .venv/bin/python scripts/build_report.py TEMPLATE.docx submission/

Reads submission/figure1.png, figure2.png and report_numbers.json (all written
by Haq_Asrar_Processing.ipynb) and writes submission/Haq_Asrar_Report.docx.
The PDF is exported from Word (see make_submission.sh).

Inline markup in the text below: **bold**, *italic*, _{subscript}, ^{superscript}.
"""
import copy, json, os, re, sys
import docx
from docx.shared import Emu, Pt
from docx.oxml.ns import qn

TEMPLATE, OUT = sys.argv[1], sys.argv[2]
N = json.load(open(os.path.join(OUT, "report_numbers.json")))
EMU_IN = 914400

# --------------------------------------------------------------------- text
TITLE = "Has Tornado Alley Moved East? (1954–2024)"
BYLINE = "Asrar ul Haq   |   EAPS 22500 Final Mini-Project, Option 1   |   Fall 2026"

QUESTION = [
    "Has the part of the United States that gets the most tornadoes moved east, out of the Great Plains "
    "and toward the Mid-South, and is it still moving? Professor Ernest Agee and his co-authors here at "
    "Purdue reported this shift for 1954–2013 (Agee et al. 2016), and I wanted to know whether it holds up "
    "when I redo their analysis myself with eleven more years of data. As a student in Indiana, I care "
    "because if the tornado hot spot is drifting east, the towns that most need sirens, shelters and "
    "drills are changing too."
]

DATA = [
    "**Data.** I used NOAA’s Storm Prediction Center (SPC) Severe Weather Database, which lists every "
    "U.S. tornado since 1950 with its date, (Enhanced) Fujita rating, and touchdown and lift-off "
    "coordinates. I downloaded "
    "*1950-2024_all_tornadoes.csv* (73,271 rows; link in References). Following "
    "Agee et al. (2016), I kept 1954–2024 and only tornadoes rated (E)F1 or stronger, which leaves "
    f"{N['tornadoes']:,} tornadoes. A tornado that crosses a state line is also listed once per state; "
    f"the paper counted those extra rows, so I did too ({N['rows_used']:,} rows).",
    "**Methods.** I covered the central and eastern U.S. (30–50°N, 80–105°W) with a grid of 2.5° × 2.5° "
    "boxes and counted a tornado in every box its straight-line path touched. I compared three periods: "
    "I (1954–1983) and II (1984–2013) from the paper, plus III (2014–2024), which I added, comparing "
    "tornadoes per year because Period III is shorter. To tell a real change from a lucky streak, I resampled the years in 5-year blocks 10,000 times (a block bootstrap; Elmore et al. 2006) "
    "and called a box’s change significant if the middle 95% of the resampled changes did not include zero. "
    "All steps are in my submitted Python notebook. As a check, I get 476 "
    "tornadoes in the northern Alabama box in Period II (paper: 477) and "
    f"{N['significant_boxes_pct']}% of boxes with a significant change (paper: 27.5%).",
]

e, w = N["east_per_yr"], N["west_per_yr"]
(la1, lo1), (la3, lo3) = N["centre"]["I"], N["centre"]["III"]
RESULTS = [
    "Figure 1 shows the change in tornadoes per year from Period I to Period II. Oklahoma, northern Texas "
    "and Kansas lost tornadoes; Mississippi, Alabama, Tennessee and Kentucky gained them. The biggest gain was in central Tennessee (box E), from "
    f"{e['I']} to {e['II']} tornadoes per year (+{N['east_change_pct_I_to_II']}%), and the biggest loss was in "
    f"southwestern Oklahoma and northern Texas (box W), from {w['I']} to {w['II']} per year "
    f"(−{abs(N['west_change_pct_I_to_II'])}%). Of the 80 boxes, 23 changed significantly, and to my surprise all "
    "are losses: the Southeast gains are large, but counts there swing so much from year to year "
    "(Figure 2) that no single box passes the test alone.",
    "To put one number on the shift, I found the center of activity in each period, the average box "
    "position weighted by tornadoes per year (circles in Figure 1). It moved from "
    f"{la1:.2f}°N, {-lo1:.2f}°W in Period I to {la3:.2f}°N, {-lo3:.2f}°W in Period III. I turned the change "
    "in longitude into a distance with the arc-length equation *s* = *R* cos φ Δλ (Earth radius "
    "*R* = 6371 km, mean latitude φ = 37.06°, Δλ in radians):",
    "*s*_{east} = 6371 km × cos(37.06°) × (1.823° × π/180°) = 6371 km × 0.7980 × 0.03181 = **162 km**.",
    "For latitude, *s* = *R* Δφ = 6371 km × 0.01453 = 93 km south. Over the 50.5 years between the "
    "midpoints of Periods I and III, that is 162 km ÷ 50.5 yr ≈ 3.2 km yr^{−1} toward the east.",
    "Figure 2 follows boxes E and W year by year. They swapped places after Period I and have stayed "
    f"swapped: in 2014–2024 box E averaged {e['III']} tornadoes per year against {w['III']} in box W. The 95% "
    f"range for the gap (E − W) is +{N['east_west_ci95']['III'][0]} to +{N['east_west_ci95']['III'][1]} "
    "per year, so it is very unlikely to be zero. The gap in Period III "
    f"({e['III'] - w['III']:.1f} per year) is about the same as in Period II ({e['II'] - w['II']:.1f}), "
    "so the shift has held but not grown.",
    "To see why the moist Southeast matters, I used two equations from class. The Clausius–Clapeyron "
    "equation (M4, Moist air) gives the saturation vapor pressure, "
    "*e*_{s} = 6.11 hPa × exp[(*L*/*R*_{v})(1/273 K − 1/*T*)], with *L*/*R*_{v} = "
    "(2.5 × 10^{6} J kg^{−1}) ÷ (461 J kg^{−1} K^{−1}) = 5423 K. For warm spring air at *T* = 293 K, "
    "*e*_{s} = 23.7 hPa; at 294 K, 25.2 hPa, so 1 K of warming allows 6.5% more water vapor. The Ideal Gas "
    "Law for vapor (M3.2) turns that into a density: *ρ*_{v} = *e*/(*R*_{v}*T*) = 2525 Pa ÷ "
    "(461 J kg^{−1} K^{−1} × 294 K) = 0.0186 kg m^{−3}, up from 0.0176 kg m^{−3} at 293 K."
]

CONCLUSION = [
    "Yes. Tornado activity moved from the southern Plains toward Tennessee and Alabama between 1954 and "
    "2013, as Agee et al. (2016) found, and 2014–2024 keeps the same pattern, with the center of activity "
    "now about 160 km farther east. Several course concepts explain where tornadoes can form. A tornadic "
    "thunderstorm (M11.2, Hurricanes, tornadoes and derechos) needs moist air (M4), instability, where a "
    "rising parcel stays warmer and more buoyant than the air around it because condensing vapor releases "
    "latent heat (M5.1–M5.3, Energy and buoyancy), and wind shear from the jet stream (M9.1, Force balance). "
    "My calculation shows that a little warming adds noticeably more vapor, and so more latent heat and "
    "buoyancy. That is one way a warming climate (M11.1, Climate change) could matter, and Agee et al. "
    "split their record into a cooler Period I and a warmer Period II for that reason. My data cannot prove that warming caused the shift, though, because the climate models they "
    "cite also predict weaker low-level shear. The main limitation is the record itself: how tornadoes are "
    "reported and rated has changed over 70 years. Next, I would add the 2025 file SPC has now posted and "
    "compare the counts with instability and shear from a reanalysis such as ERA5.",
    "**Interactive version:** I also built a website where every map, period and number in this report "
    "can be explored and changed: https://tools.asrarul.com/general/alley-tracker",
]

REFERENCES = [
    "Agee, E., J. Larson, S. Childs, and A. Marmo, 2016: Spatial redistribution of U.S. tornado activity "
    "between 1954 and 2013. *J. Appl. Meteor. Climatol.*, 55, 1681–1697. "
    "https://doi.org/10.1175/JAMC-D-15-0342.1",
    "NOAA/NWS Storm Prediction Center, 2025: Severe Weather Database, *1950-2024_all_tornadoes.csv* "
    "(accessed 23 November 2026). https://www.spc.noaa.gov/wcm/data/1950-2024_all_tornadoes.csv. "
    "Column guide: https://www.spc.noaa.gov/wcm/data/SPC_severe_database_description.pdf",
    "Elmore, K. L., M. E. Baldwin, and D. M. Schultz, 2006: Field significance revisited: Spatial bias "
    "errors in forecasts as applied to the Eta Model. *Mon. Wea. Rev.*, 134, 519–531. "
    "https://doi.org/10.1175/MWR3077.1",
    "Chavas, D., 2026: EAPS 22500 Science of the Atmosphere, Fall 2026 lectures M3.2 (Ideal Gas Law), "
    "M4 (Moist air), M5 (Energy and buoyancy), M9.1 (Force balance), M11.1 (Climate change) and M11.2 "
    "(Hurricanes, tornadoes and derechos). Purdue University. https://purdue.brightspace.com",
    "Bostock, M., 2019: us-atlas 3.0.1, U.S. state outlines from U.S. Census Bureau cartographic "
    "boundaries (ISC License), used for the map in Figure 1. https://github.com/topojson/us-atlas",
    "ul Haq, A., 2026: Data and processing notebook for this report (*Haq_Asrar_Processing.ipynb*, "
    "submitted with it), and an interactive version of the analysis: "
    "https://tools.asrarul.com/general/alley-tracker",
]

ACK = (
    "Thank you to Professor Daniel Chavas for teaching EAPS 22500 and for the course concepts used here, "
    "and to Professor Ernest Agee and his co-authors, whose method this project follows."
)

AI = (
    "I used Claude Opus 5.5 (Anthropic), a generative AI model, throughout this project: it wrote most of "
    "the Python code and the web tool from my instructions and helped draft and edit this report. I chose "
    "the question and the method, checked the numbers against the notebook output and Agee et al. (2016), "
    "and I am responsible for the final content."
)

CAP1 = (
    "Change in (E)F1+ tornadoes per year per box, 1984–2013 minus 1954–1983 (red = more). "
    "Dots: significant change; I–III: center of activity. Notice the center moving east."
)
CAP2 = (
    "(E)F1+ tornadoes per year in box E (central Tennessee, 35–37.5°N, 85–87.5°W) and box W "
    "(SW Oklahoma / N Texas, 32.5–35°N, 97.5–100°W); thick lines are period means. Notice that the "
    "boxes swap places after 1983 and stay swapped through 2024."
)

# --------------------------------------------------------------------- helpers
TOKEN = re.compile(r"(\*\*.+?\*\*|\*.+?\*|_\{.+?\}|\^\{.+?\})")


def fill(p, text, italic=False):
    """Replace a paragraph's runs with `text` (inline markup), in default (black) colour."""
    for r in list(p.runs):
        r._r.getparent().remove(r._r)
    for part in TOKEN.split(text):
        if not part:
            continue
        if part.startswith("**"):
            r = p.add_run(part[2:-2]); r.bold = True
        elif part.startswith("*"):
            r = p.add_run(part[1:-1]); r.italic = True
        elif part.startswith("_{"):
            r = p.add_run(part[2:-1]); r.font.subscript = True
        elif part.startswith("^{"):
            r = p.add_run(part[2:-1]); r.font.superscript = True
        else:
            r = p.add_run(part)
        if italic:
            r.italic = True


def clone_after(p, text, **kw):
    """New paragraph with p's formatting, inserted after p."""
    el = copy.deepcopy(p._p)
    p._p.addnext(el)
    q = docx.text.paragraph.Paragraph(el, p._parent)
    fill(q, text, **kw)
    return q


def fill_many(p, texts):
    fill(p, texts[0])
    last = p
    for t in texts[1:]:
        last = clone_after(last, t)
    return last


def set_picture(tbl, rid, png, docpr_id):
    from PIL import Image
    wpx, hpx = Image.open(png).size
    cx = int(3.3 * EMU_IN); cy = int(cx * hpx / wpx)
    for ext in tbl.iter(qn("wp:extent")):
        ext.set("cx", str(cx)); ext.set("cy", str(cy))
    for ext in tbl.iter(qn("a:ext")):
        ext.set("cx", str(cx)); ext.set("cy", str(cy))
    for blip in tbl.iter(qn("a:blip")):
        blip.set(qn("r:embed"), rid)
    for dp in tbl.iter(qn("wp:docPr")):
        dp.set("id", str(docpr_id)); dp.set("name", f"Figure {docpr_id}"); dp.set("descr", os.path.basename(png))
        dp.set("title", f"Figure {docpr_id}")


def set_caption(tbl, number, text):
    cap = [docx.text.paragraph.Paragraph(p, None) for p in tbl.iter(qn("w:p"))][-1]
    runs = cap.runs
    for r in runs[1:]:
        r._r.getparent().remove(r._r)
    runs[0].text = f"Figure {number}. "
    cap.add_run(text)


# --------------------------------------------------------------------- build
doc = docx.Document(TEMPLATE)
P = doc.paragraphs
by_text = lambda s: next(p for p in doc.paragraphs if p.text.strip().startswith(s))

fill(P[0], TITLE)
fill(P[1], BYLINE, italic=True)
P[2]._p.getparent().remove(P[2]._p)                       # "Keep these settings ..." (gray)

fill_many(by_text("[2–3 sentences"), QUESTION)
fill_many(by_text("[1) Dataset"), DATA)

# Results: first placeholder takes all result paragraphs; the two instruction paragraphs go
first = by_text("[Describe what your figure")
for s in ("[The example figure", "[If you have a second"):
    q = by_text(s); q._p.getparent().remove(q._p)
res = [first]
fill(first, RESULTS[0])
for t in RESULTS[1:]:
    res.append(clone_after(res[-1], t))
eq = res[2]                                                # the worked equation on its own line
eq.paragraph_format.left_indent = Pt(18)

fill_many(by_text("[Your answer to your question"), CONCLUSION)
fill_many(by_text("[One entry per source"), REFERENCES)
for p in doc.paragraphs:                                   # hanging indent for references
    if p.text.startswith(("Agee, E.", "NOAA/NWS", "Elmore,", "Chavas,", "Bostock,", "ul Haq, A.")):
        p.paragraph_format.left_indent = Pt(18); p.paragraph_format.first_line_indent = Pt(-18)

ai_head = by_text("AI statement")
ack_head = copy.deepcopy(ai_head._p); ai_head._p.addprevious(ack_head)
ack_head = docx.text.paragraph.Paragraph(ack_head, ai_head._parent); ack_head.runs[0].text = "Acknowledgments"
ack_body = copy.deepcopy(by_text("[1–2 sentences on whether")._p); ai_head._p.addprevious(ack_body)
fill(docx.text.paragraph.Paragraph(ack_body, ai_head._parent), ACK)
fill(by_text("[1–2 sentences on whether"), AI)

# Figures: reuse the template's floating box for Figure 1, copy it for Figure 2
body = doc.element.body
tbl1 = body.find(qn("w:tbl"))
rid1 = tbl1.find(".//" + qn("a:blip")).get(qn("r:embed"))
doc.part.related_parts[rid1]._blob = open(os.path.join(OUT, "figure1.png"), "rb").read()
set_picture(tbl1, rid1, os.path.join(OUT, "figure1.png"), 1)
set_caption(tbl1, 1, CAP1)

tbl2 = copy.deepcopy(tbl1)
rid2, _ = doc.part.get_or_add_image(os.path.join(OUT, "figure2.png"))
set_picture(tbl2, rid2, os.path.join(OUT, "figure2.png"), 2)
set_caption(tbl2, 2, CAP2)
res[4]._p.addprevious(tbl2)                               # anchored to the Figure 2 paragraph

doc.core_properties.author = "Asrar ul Haq"
doc.core_properties.title = TITLE
out = os.path.join(OUT, "Haq_Asrar_Report.docx")
doc.save(out)
print("wrote", out)
