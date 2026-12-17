"""
build_notebook.py -- writes the submission notebook (Colab-ready) from the cell
sources below, so the notebook stays reviewable as plain text in git.

    .venv/bin/python scripts/build_notebook.py submission/Haq_Asrar_Processing.ipynb

The notebook is self-contained: it downloads the NOAA SPC file itself (or uses
a local copy next to it), repeats the counting rule of tornado_core.py, and
draws Figure 1 and Figure 2 of the report plus every number quoted in it.
"""
import sys
import nbformat as nbf

MD, CODE = nbf.v4.new_markdown_cell, nbf.v4.new_code_cell

cells = [
MD("""# Has U.S. tornado activity moved east? (1954–2024)
**Asrar ul Haq · EAPS 22500 Final Mini-Project, Option 1 · Fall 2026**

This notebook makes every figure and number in my report from the raw NOAA data. Run it top to bottom
(Runtime → Run all in Google Colab). It takes about a minute.

* **Data:** NOAA/NWS Storm Prediction Center, *Severe Weather Database*, file `1950-2024_all_tornadoes.csv`,
  downloaded from <https://www.spc.noaa.gov/wcm/data/1950-2024_all_tornadoes.csv>
  (column guide: <https://www.spc.noaa.gov/wcm/data/SPC_severe_database_description.pdf>).
* **Method:** follows Agee, Larson, Childs and Marmo (2016), *J. Appl. Meteor. Climatol.*, 55, 1681–1697,
  <https://doi.org/10.1175/JAMC-D-15-0342.1>, then extends it past 2013."""),

MD("## 1. Get the data\nIf `1950-2024_all_tornadoes.csv` is already in the working folder (it is included in my submission), it is used. Otherwise it is downloaded from NOAA."),
CODE("""import os, json, urllib.request
import numpy as np, pandas as pd
import matplotlib.pyplot as plt
from matplotlib.colors import TwoSlopeNorm

DATA_URL = "https://www.spc.noaa.gov/wcm/data/1950-2024_all_tornadoes.csv"
CSV = "1950-2024_all_tornadoes.csv"
for path in (CSV, os.path.join("data", CSV)):
    if os.path.exists(path):
        CSV = path
        break
else:
    urllib.request.urlretrieve(DATA_URL, CSV)

raw = pd.read_csv(CSV)
print(CSV, "|", len(raw), "rows |", raw.yr.min(), "to", raw.yr.max())
raw.head(3)"""),

MD("""## 2. Choose the tornadoes (same rules as Agee et al. 2016)
* Years 1954–2024, and only tornadoes rated **(E)F1 or stronger** (`mag >= 1`); F0 and unknown ratings are left out.
* The file has one row for each whole tornado track (`sg = 1`) and, for tornadoes that cross a state line,
  one extra row per state piece (`sg = 2`). Like the paper, I keep both kinds of row. Keeping only whole tracks gives
  numbers 5–12% below the paper's in several boxes."""),
CODE("""df = raw[raw.sg.isin([1, 2]) & raw.yr.between(1954, 2024)].copy()
df["mag"] = pd.to_numeric(df["mag"], errors="coerce")
df = df[df.mag >= 1].reset_index(drop=True)
print(len(df), "(E)F1+ rows used;", int((df.sg == 1).sum()), "distinct tornadoes")"""),

MD("""## 3. Count tornadoes in 2.5° boxes
The study area is 30–50°N, 80–105°W, cut into 8 × 10 boxes of 2.5°. A tornado counts once in every box its
straight-line path starts in, ends in or crosses. Paths with no recorded end point count in their start box only."""),
CODE("""LAT0, LON0, D, NY, NX = 30.0, -105.0, 2.5, 8, 10

def boxes_on_path(slat, slon, elat, elon):
    x0, y0 = (slon - LON0) / D, (slat - LAT0) / D
    if elat == 0 or elon == 0:
        pts = [(x0, y0)]
    else:
        x1, y1 = (elon - LON0) / D, (elat - LAT0) / D
        ts = {0.0, 1.0}
        for a0, a1 in ((x0, x1), (y0, y1)):          # where the path crosses a grid line
            if a1 != a0:
                lo, hi = sorted((a0, a1))
                for k in range(int(np.ceil(lo)), int(np.floor(hi)) + 1):
                    t = (k - a0) / (a1 - a0)
                    if 0 < t < 1:
                        ts.add(t)
        ts = sorted(ts)
        pts = [(x0, y0), (x1, y1)] + [(x0 + (x1 - x0) * (a + b) / 2, y0 + (y1 - y0) * (a + b) / 2)
                                      for a, b in zip(ts[:-1], ts[1:])]
    out = set()
    for x, y in pts:
        ix, iy = int(np.floor(x)), int(np.floor(y))
        if 0 <= iy < NY and 0 <= ix < NX:
            out.add((iy, ix))
    return out

YEARS = np.arange(1954, 2025)
G = np.zeros((len(YEARS), NY, NX))          # tornadoes per year per box
for r in df.itertuples():
    for iy, ix in boxes_on_path(r.slat, r.slon, r.elat, r.elon):
        G[r.yr - 1954, iy, ix] += 1

PERIODS = {"I": (1954, 1983), "II": (1984, 2013), "III": (2014, 2024)}
idx = {p: np.where((YEARS >= a) & (YEARS <= b))[0] for p, (a, b) in PERIODS.items()}
mean = {p: G[i].mean(0) for p, i in idx.items()}          # tornadoes per year, per box
total = {p: G[i].sum(0) for p, i in idx.items()}
# quick check against two numbers the paper publishes (box = (row, column) from the south-west corner)
print("SE Oklahoma / NE Texas box, Period I:", int(total["I"][1, 3]), "tornadoes (Agee et al. 2016: 477)")
print("Northern Alabama box, Period II:     ", int(total["II"][1, 7]), "tornadoes (Agee et al. 2016: 477)")"""),

MD("""## 4. Which boxes changed for real? (block bootstrap)
For each box I resample 5-year blocks of years 10,000 times and get a 95% range for the change in the yearly mean
(Period II − Period I). If that range does not include zero, the change counts as significant (dots in Figure 1).
This is the local test used by Agee et al. (2016), following Elmore et al. (2006)."""),
CODE("""rng = np.random.default_rng(1)

def block_sample(n, n_boot=10000, block=5):
    k = int(np.ceil(n / block))
    starts = rng.integers(0, n - block + 1, size=(n_boot, k))
    return (starts[:, :, None] + np.arange(block)).reshape(n_boot, -1)[:, :n]

XA, XB = G[idx["I"]].reshape(30, -1), G[idx["II"]].reshape(30, -1)
boot = XB[block_sample(30)].mean(1) - XA[block_sample(30)].mean(1)
lo, hi = np.percentile(boot, [2.5, 97.5], axis=0)
significant = ((lo > 0) | (hi < 0)).reshape(NY, NX)
print(int(significant.sum()), "of 80 boxes changed significantly =", round(100 * significant.mean(), 1), "% (paper: 27.5%)")
change_I_II = (G[idx["II"]].mean(0) - G[idx["I"]].mean(0))
print("significant gains:", int((significant & (change_I_II > 0)).sum()), "| significant losses:", int((significant & (change_I_II < 0)).sum()))"""),

MD("""## 5. Where is the centre of activity? (calculation used in the report)
The centre is the average box position, weighted by each box's tornadoes per year. To turn a change in
latitude/longitude into kilometres I use arc length on a sphere, **s = R·Δθ** (Δθ in radians, R = 6371 km); for
east–west distance the radius of the latitude circle is R·cos φ."""),
CODE("""R = 6371.0                                            # km, mean Earth radius
lat_c = LAT0 + D * (np.arange(NY) + 0.5)              # box-centre latitudes, deg N
lon_c = LON0 + D * (np.arange(NX) + 0.5)              # box-centre longitudes, deg E
LAT, LON = np.meshgrid(lat_c, lon_c, indexing="ij")

centre = {p: ((m * LAT).sum() / m.sum(), (m * LON).sum() / m.sum()) for p, m in mean.items()}
for p, (la, lo_) in centre.items():
    print(f"Period {p}: centre {la:.2f} N, {-lo_:.2f} W")

def shift_km(a, b):
    (la1, lo1), (la2, lo2) = centre[a], centre[b]
    phi = np.radians((la1 + la2) / 2)
    east = R * np.cos(phi) * np.radians(lo2 - lo1)
    north = R * np.radians(la2 - la1)
    return east, north

for b in ("II", "III"):
    e, n = shift_km("I", b)
    print(f"I -> {b}: {e:.0f} km east, {-n:.0f} km south")
(la1, lo1), (la3, lo3) = centre["I"], centre["III"]
print(f"Worked numbers, I -> III: dlon = {lo3 - lo1:.3f} deg = {np.radians(lo3 - lo1):.5f} rad, "
      f"mean lat = {(la1 + la3) / 2:.2f} deg, cos = {np.cos(np.radians((la1 + la3) / 2)):.4f}, "
      f"dlat = {la3 - la1:.3f} deg = {np.radians(la3 - la1):.5f} rad")"""),

MD("""## 6. East box vs west box, and the years after 2013
The *east* box is the one that gained the most tornadoes (Period II − I); the *west* box is the one that lost the most.
For each period I resample years 10,000 times to get a 95% range for (east − west), as in the paper's Figure 12."""),
CODE("""d = total["II"] - total["I"]
E = np.unravel_index(np.argmax(d), d.shape); W = np.unravel_index(np.argmin(d), d.shape)
name = lambda b: f"{LAT0 + D*b[0]:g}-{LAT0 + D*(b[0]+1):g}N, {-(LON0 + D*b[1]):g}-{-(LON0 + D*(b[1]+1)):g}W"
print("east box:", name(E), "(central Tennessee) | west box:", name(W), "(SW Oklahoma / N Texas)")
east, west = G[:, E[0], E[1]], G[:, W[0], W[1]]

rng2 = np.random.default_rng(2)
summary = {}
for p, i in idx.items():
    e, w = east[i], west[i]; n = len(i)
    m = (e[rng2.integers(0, n, (10000, n))] - w[rng2.integers(0, n, (10000, n))]).mean(1)
    summary[p] = dict(years=f"{YEARS[i][0]}-{YEARS[i][-1]}", east=e.mean(), west=w.mean(),
                      ci95=np.percentile(m, [2.5, 97.5]))
    print(f"Period {p} {summary[p]['years']}: east {e.mean():5.1f}/yr  west {w.mean():5.1f}/yr  "
          f"east-west 95% range {summary[p]['ci95'][0]:+.1f} to {summary[p]['ci95'][1]:+.1f}")"""),

MD("""## 7. Equations from class: moisture (EAPS 22500 M4 and M3)
Clausius–Clapeyron gives the saturation vapor pressure, e_s = 6.11 hPa × exp[(L/R_v)(1/273 K − 1/T)];
the Ideal Gas Law for water vapor gives its density, ρ_v = e/(R_v T)."""),
CODE("""L, Rv = 2.5e6, 461.0                 # J/kg latent heat of vaporization, J/(kg K) gas constant for vapor
def e_s(T):                           # saturation vapor pressure, hPa
    return 6.11 * np.exp((L / Rv) * (1 / 273 - 1 / T))
print(f"L/Rv = {L / Rv:.0f} K")
for T in (293, 294):
    rho_v = e_s(T) * 100 / (Rv * T)   # hPa -> Pa, kg/m^3
    print(f"T = {T} K: e_s = {e_s(T):.1f} hPa, rho_v = {rho_v:.4f} kg/m^3")
print(f"increase for 1 K: {100 * (e_s(294) / e_s(293) - 1):.1f} %")"""),

MD("## 8. Figures"),
CODE("""plt.rcParams.update({"font.family": "sans-serif", "font.sans-serif": ["Arial", "Liberation Sans", "DejaVu Sans"], "font.size": 9, "axes.titlesize": 9})

# State outlines: U.S. Census boundaries via the us-atlas TopoJSON (ISC licence)
ATLAS = "states-10m.json"
if not os.path.exists(ATLAS):
    urllib.request.urlretrieve("https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json", ATLAS)
topo = json.load(open(ATLAS))
sc, tr = topo["transform"]["scale"], topo["transform"]["translate"]
arcs = []
for arc in topo["arcs"]:
    xy = np.cumsum(np.array(arc, float), axis=0)
    arcs.append(np.c_[xy[:, 0] * sc[0] + tr[0], xy[:, 1] * sc[1] + tr[1]])

def draw_states(ax):
    for a in arcs:
        if a[:, 0].max() > -110 and a[:, 0].min() < -75 and a[:, 1].max() > 28 and a[:, 1].min() < 52:
            ax.plot(a[:, 0], a[:, 1], color="0.35", lw=0.4, zorder=3)"""),
CODE("""# Figure 1: change in yearly tornadoes per box, Period II - Period I, with the centre of activity
change = mean["II"] - mean["I"]
fig, ax = plt.subplots(figsize=(3.3, 2.6), dpi=300)
lim = np.abs(change).max()
pc = ax.pcolormesh(LON0 + D * np.arange(NX + 1), LAT0 + D * np.arange(NY + 1), change,
                   cmap="RdBu_r", norm=TwoSlopeNorm(0, -lim, lim), zorder=1)
draw_states(ax)
sy, sx = np.where(significant)
ax.scatter(lon_c[sx], lat_c[sy], s=5, c="k", zorder=4)
cx = [centre[p][1] for p in PERIODS]; cy = [centre[p][0] for p in PERIODS]
ax.plot(cx, cy, "-", color="k", lw=1.0, zorder=5)
ax.scatter(cx, cy, s=[16, 16, 26], c=["white", "0.6", "k"], edgecolors="k", linewidths=0.7, zorder=6)
for p, x, y in zip(PERIODS, cx, cy):
    ax.annotate(p, (x, y), xytext=(0, 5), textcoords="offset points", ha="center", fontsize=7, fontweight="bold", zorder=7)
ax.set_xlim(-105, -80); ax.set_ylim(30, 50); ax.set_aspect(1 / np.cos(np.radians(40)))
ax.set_xticks([-105, -100, -95, -90, -85, -80]); ax.set_xticklabels(["105", "100", "95", "90", "85", "80"])
ax.set_yticks([30, 35, 40, 45, 50])
ax.set_xlabel("Longitude (°W)"); ax.set_ylabel("Latitude (°N)")
cb = fig.colorbar(pc, ax=ax, shrink=0.9, pad=0.02)
cb.set_label("Change (tornadoes yr$^{-1}$ per box)", fontsize=8); cb.ax.tick_params(labelsize=7)
for b, lab in ((E, "E"), (W, "W")):                     # the two boxes of Figure 2
    ax.add_patch(plt.Rectangle((LON0 + D * b[1], LAT0 + D * b[0]), D, D, fill=False, ec="k", lw=1.3, zorder=5))
    ax.text(LON0 + D * b[1] + 0.25, LAT0 + D * b[0] + 0.25, lab, fontsize=7, fontweight="bold", zorder=7)
fig.tight_layout(pad=0.2)
fig.savefig("figure1.png", dpi=300)
plt.show()"""),
CODE("""# Figure 2: yearly (E)F1+ tornadoes in the east and west boxes, with period means
fig, ax = plt.subplots(figsize=(3.3, 2.3), dpi=300)
ax.plot(YEARS, east, color="#c0392b", lw=0.7, alpha=0.45)
ax.plot(YEARS, west, color="#2c6fbb", lw=0.7, alpha=0.45)
for p, (a, b) in PERIODS.items():
    s = summary[p]
    ax.hlines(s["east"], a, b, color="#c0392b", lw=2.2, label="East: central TN" if p == "I" else None)
    ax.hlines(s["west"], a, b, color="#2c6fbb", lw=2.2, label="West: SW OK / N TX" if p == "I" else None)
for x in (1983.5, 2013.5):
    ax.axvline(x, color="0.6", lw=0.6, ls="--")
top = 1.15 * max(east.max(), west.max())
for p, (a, b) in PERIODS.items():
    ax.text((a + b) / 2, 0.93 * top, p, ha="center", fontsize=7.5, color="0.35", fontweight="bold")
ax.set_ylim(0, top); ax.set_xlim(1953, 2025)
ax.set_xlabel("Year"); ax.set_ylabel("(E)F1+ tornadoes yr$^{-1}$ in box")
ax.legend(loc="upper left", fontsize=6.5, frameon=False, bbox_to_anchor=(0.0, 0.9))
fig.tight_layout(pad=0.2)
fig.savefig("figure2.png", dpi=300)
plt.show()"""),

MD("## 9. Numbers quoted in the report"),
CODE("""e1, e2 = summary["I"]["east"], summary["II"]["east"]
w1, w2 = summary["I"]["west"], summary["II"]["west"]
out = {
    "rows_used": int(len(df)), "tornadoes": int((df.sg == 1).sum()),
    "significant_boxes_pct": round(100 * significant.mean(), 1),
    "east_box": name(E), "west_box": name(W),
    "east_per_yr": {p: round(float(s["east"]), 1) for p, s in summary.items()},
    "west_per_yr": {p: round(float(s["west"]), 1) for p, s in summary.items()},
    "east_west_ci95": {p: [round(float(v), 1) for v in s["ci95"]] for p, s in summary.items()},
    "east_change_pct_I_to_II": round(100 * (e2 - e1) / e1),
    "west_change_pct_I_to_II": round(100 * (w2 - w1) / w1),
    "centre": {p: [round(float(c[0]), 2), round(float(c[1]), 2)] for p, c in centre.items()},
    "shift_km_I_to_II": [round(float(v)) for v in shift_km("I", "II")],
    "shift_km_I_to_III": [round(float(v)) for v in shift_km("I", "III")],
}
print(json.dumps(out, indent=1))
json.dump(out, open("report_numbers.json", "w"), indent=1)"""),
]

nb = nbf.v4.new_notebook(cells=cells, metadata={
    "kernelspec": {"name": "python3", "display_name": "Python 3", "language": "python"},
    "language_info": {"name": "python"}, "colab": {"provenance": []}})
nbf.write(nb, sys.argv[1])
print("wrote", sys.argv[1])
