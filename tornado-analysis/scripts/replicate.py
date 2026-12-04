"""
replicate.py -- (1) our own analysis from the raw SPC file, (2) validation
against every number Agee et al. (2016) publish, (3) the identical method
applied after 2013 (Period III), with and without the record year 2024.

Counting rule (see tornado_core.load): whole tracks plus state segments, the
rule that reproduces the paper.  Paper numbers are compared at the box the
paper NAMES (e.g. "southeastern Oklahoma / northeastern Texas"), not at
whichever box happens to be largest in our run; "largest increase/decrease"
style numbers are compared at our own extreme box.

Data check: if --archive is given (the SPC file as published in 2015, which
the authors would have used; Wayback Machine copy), its 1954-2013 records are
compared with the current file and the whole validation is repeated on it.

Usage: python3 -I replicate.py --csv SPC_all.csv --out DIR [--archive OLD.csv]
Writes DIR/replication.json and prints a validation table.
"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # our own core module
import numpy as np
from tornado_core import (load, box_records, annual, period_idx, field_significance,
                          bootstrap_diff, box_name)

ap = argparse.ArgumentParser()
ap.add_argument('--csv', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--archive'); ap.add_argument('--last', type=int, default=2024)
A = ap.parse_args()

YEARS = list(range(1954, A.last + 1))
I, II = period_idx(YEARS, 1954, 1983), period_idx(YEARS, 1984, 2013)
III = period_idx(YEARS, 2014, A.last); III_ex = period_idx(YEARS, 2014, A.last, exclude=(2024,))

def tot(G, idx): return G[idx].sum(0)
def at(g, b): return int(round(g[b]))
def argmax(g): return tuple(int(v) for v in np.unravel_index(np.argmax(g), g.shape))
def argmin(g): return tuple(int(v) for v in np.unravel_index(np.argmin(g), g.shape))

# Places the paper names -> our boxes (iy, ix); city inside the box in brackets
SE_OK = (1, 3)        # 32.5-35N, 97.5-95W   [Durant OK / Paris TX]  "SE Oklahoma / NE Texas"
E_OK = (2, 3)         # 35-37.5N, 97.5-95W   [Tulsa]                 "eastern Oklahoma"
N_AL = (1, 7)         # 32.5-35N, 87.5-85W   [Huntsville]
CENTRAL_TN = (2, 7)   # 35-37.5N, 87.5-85W   [Nashville]
W_TN = (2, 6)         # 35-37.5N, 90-87.5W   [Jackson TN]
S_MISS = (0, 5)       # 30-32.5N, 92.5-90W   [SW Mississippi / E Louisiana]


def validate(df, tracks):
    """Every number the paper publishes, computed from df (paper rows) / tracks (sg=1)."""
    B = box_records(df)
    def grids(thr, days=False, season=None): return annual(B, YEARS, thr, days, season)
    V = []
    def row(group, what, paper, ours, box, place, approx=False):
        V.append(dict(group=group, what=what + (' (from stated %)' if approx else ''), paper=paper, ours=ours,
                      box=box_name(box) if isinstance(box, tuple) else box, place=place,
                      diff_pct=round(100 * (ours - paper) / abs(paper), 1) if paper else None))

    # ---- annual counts (Sec. 2a, Fig. 2)
    G = grids(1); gI, gII = tot(G, I), tot(G, II)
    row('F1+ tornadoes', 'SE Oklahoma / NE Texas, Period I', 477, at(gI, SE_OK), SE_OK, 'Period I maximum in the paper')
    row('F1+ tornadoes', 'SE Oklahoma / NE Texas, Period II', 260, at(gII, SE_OK), SE_OK, 'same box')
    row('F1+ tornadoes', 'Northern Alabama, Period II', 477, at(gII, N_AL), N_AL, 'Period II maximum in the paper')
    row('F1+ tornadoes', 'Northern Alabama, Period I', 323, at(gI, N_AL), N_AL, 'same box')
    G = grids(2); gI, gII = tot(G, I), tot(G, II); d = gII - gI
    row('F2+ tornadoes', 'Eastern Oklahoma, Period I', 271, at(gI, E_OK), E_OK, 'Period I maximum in the paper')
    row('F2+ tornadoes', 'Eastern Oklahoma, Period II', 123, at(gII, E_OK), E_OK, 'same box')
    row('F2+ tornadoes', 'Busiest box, Period II', 185, at(gII, argmax(gII)), argmax(gII), 'northern Alabama')
    row('F2+ tornadoes', 'Largest decrease (II - I)', -159, at(d, argmin(d)), argmin(d), 'SE Oklahoma / NE Texas')
    row('F2+ tornadoes', 'Eastern Oklahoma change', -148, at(d, E_OK), E_OK, 'eastern Oklahoma')
    row('F2+ tornadoes', 'Central Tennessee, Period I', 84, at(gI, CENTRAL_TN), CENTRAL_TN, 'central Tennessee')
    row('F2+ tornadoes', 'Central Tennessee, Period II', 166, at(gII, CENTRAL_TN), CENTRAL_TN, 'central Tennessee')

    # ---- tornado days (Fig. 3)
    G = grids(1, True); gI, gII = tot(G, I), tot(G, II); d = gII - gI; b1, b2 = argmax(gI), argmax(gII)
    row('F1+ tornado days', 'Most days, Period I', 246, at(gI, b1), b1, 'S Oklahoma / N Texas')
    row('F1+ tornado days', 'Same box, Period II', 128, at(gII, b1), b1, 'paper: -48%', approx=True)
    row('F1+ tornado days', 'Most days, Period II', 208, at(gII, b2), b2, 'southern Mississippi')
    row('F1+ tornado days', 'Same box, Period I', 219, at(gI, b2), b2, 'paper: -5%', approx=True)
    row('F1+ tornado days', 'Largest decrease (II - I)', -137, at(d, argmin(d)), argmin(d), 'SW Oklahoma / N-central Texas')
    row('F1+ tornado days', 'Central Tennessee change', 29, at(d, CENTRAL_TN), CENTRAL_TN, 'central Tennessee')
    G = grids(2, True); gI, gII = tot(G, I), tot(G, II); d = gII - gI; b1 = argmax(gI)
    row('F2+ tornado days', 'Most days, Period I', 151, at(gI, b1), b1, 'traditional Tornado Alley')
    row('F2+ tornado days', 'Same box, Period II', 56, at(gII, b1), b1, 'traditional Tornado Alley')
    row('F2+ tornado days', 'Central Tennessee change', 25, at(d, CENTRAL_TN), CENTRAL_TN, 'central Tennessee')
    G = grids(3, True); gI, gII = tot(G, I), tot(G, II)
    row('F3+ tornado days', 'Central Tennessee, Period I', 14, at(gI, CENTRAL_TN), CENTRAL_TN, 'central Tennessee')
    row('F3+ tornado days', 'Central Tennessee, Period II', 28, at(gII, CENTRAL_TN), CENTRAL_TN, 'central Tennessee')

    # ---- seasons (Figs. 4-7, Sec. 4)
    def S(season, thr):
        G = grids(thr, False, season); gI, gII = tot(G, I), tot(G, II); return gI, gII, gII - gI
    gI, gII, d = S('DJF', 1)
    row('DJF F1+ tornadoes', 'Largest increase', 56, at(d, argmax(d)), argmax(d), 'central Tennessee')
    gI, gII, d = S('MAM', 1); c = argmax(gI)
    row('MAM F1+ tornadoes', 'Busiest box, Period I', 308, at(gI, c), c, 'central Oklahoma')
    row('MAM F1+ tornadoes', 'Same box, Period II', 263, at(gII, c), c, 'central Oklahoma')
    row('MAM F1+ tornadoes', 'Northern Alabama, Period II', 283, at(gII, N_AL), N_AL, 'northern Alabama')
    row('MAM F1+ tornadoes', 'Largest increase', 105, at(d, argmax(d)), argmax(d), 'central Tennessee')
    row('MAM F1+ tornadoes', 'Largest decrease', -172, at(d, argmin(d)), argmin(d), 'N-central Texas / SW Oklahoma')
    gI, gII, d = S('MAM', 2)
    row('MAM F2+ tornadoes', 'Largest decrease', -105, at(d, argmin(d)), argmin(d), 'traditional Tornado Alley')
    row('MAM F2+ tornadoes', 'Central Tennessee, Period I', 65, at(gI, CENTRAL_TN), CENTRAL_TN, 'central Tennessee')
    row('MAM F2+ tornadoes', 'Central Tennessee, Period II', 101, at(gII, CENTRAL_TN), CENTRAL_TN, 'central Tennessee')
    gI, gII, d = S('JJA', 1); c = argmin(d)
    row('JJA F1+ tornadoes', 'Largest decrease', -81, at(d, c), c, 'Oklahoma')
    row('JJA F1+ tornadoes', 'Same box, Period I', 101, at(gI, c), c, 'central Oklahoma')
    row('JJA F1+ tornadoes', 'Same box, Period II', 20, at(gII, c), c, 'central Oklahoma')
    row('JJA F1+ tornadoes', 'Largest increase', 48, at(d, argmax(d)), argmax(d), 'eastern Colorado')
    gI, gII, d = S('JJA', 2)
    row('JJA F2+ tornadoes', 'Largest decrease', -44, at(d, argmin(d)), argmin(d), 'east-central Oklahoma')
    gI, gII, d = S('SON', 1)
    row('SON F1+ tornadoes', 'Western Tennessee, Period I', 18, at(gI, W_TN), W_TN, 'western Tennessee')
    row('SON F1+ tornadoes', 'Western Tennessee, Period II', 81, at(gII, W_TN), W_TN, 'western Tennessee')
    row('SON F1+ tornadoes', 'Largest increase', 63, at(d, argmax(d)), argmax(d), 'western Tennessee')
    row('SON F1+ tornadoes', 'Southern Mississippi, Period I', 74, at(gI, S_MISS), S_MISS, 'southern Mississippi')
    row('SON F1+ tornadoes', 'Southern Mississippi, Period II', 124, at(gII, S_MISS), S_MISS, 'southern Mississippi')
    gI, gII, d = S('SON', 2)
    row('SON F2+ tornadoes', 'Largest increase', 22, at(d, argmax(d)), argmax(d), 'W Tennessee / W Kentucky / S Illinois')

    # ---- state totals (paper Sec. 1, "preliminary", by state of touchdown; one row per tornado)
    for st, (p1, p2), name in [('OK', (1096, 713), 'Oklahoma'), ('TN', (275, 457), 'Tennessee')]:
        for p, paper, idx in [('I', p1, (1954, 1983)), ('II', p2, (1984, 2013))]:
            row('State totals', f'{name} F1+ tornadoes, Period {p}', paper,
                int(((tracks.st == st) & tracks.yr.between(*idx)).sum()), 'state', name)

    # ---- field significance (Sec. 3)
    FS = {f'f{t}_II_vs_I': field_significance(grids(t), I, II) for t in (1, 2)}
    for t, n_paper in ((1, 27.5), (2, 37.5)):
        r = FS[f'f{t}_II_vs_I']
        V.append(dict(group='Field significance', what=f'F{t}+ share of boxes significant (%)', paper=n_paper, ours=r['N_pct'], box='all 80 boxes', place='', diff_pct=None))
        V.append(dict(group='Field significance', what=f'F{t}+ threshold (%)', paper=8.75, ours=r['threshold_pct'], box='all 80 boxes', place='', diff_pct=None))
    return V, FS, B


df = load(A.csv, 1954, A.last)                       # paper rows (tracks + state segments)
tracks = load(A.csv, 1954, A.last, rows='tracks')    # one row per tornado
V, FS, B = validate(df, tracks)

def score(V):
    c = [abs(v['diff_pct']) for v in V if v['diff_pct'] is not None]
    return dict(n=len(c), within5=sum(x <= 5 for x in c), within10=sum(x <= 10 for x in c),
                mean_abs_pct=round(float(np.mean(c)), 1))

# ------------------------------------------------------------- data check vs the 2015 SPC file
CHECK = None
if A.archive:
    old_tracks = load(A.archive, 1954, 2013, rows='tracks')
    new_tracks = tracks[tracks.yr <= 2013]
    key = ['yr', 'mo', 'dy', 'st', 'slat', 'slon']
    m = new_tracks.merge(old_tracks, on=key, how='outer', suffixes=('', '_old'), indicator=True)
    both = m[m._merge == 'both']
    V_old, _, _ = validate(load(A.archive, 1954, 2013), old_tracks)
    CHECK = dict(archive=os.path.basename(A.archive),
                 f1_tracks_current=int(len(new_tracks)), f1_tracks_archive=int(len(old_tracks)),
                 only_current=int((m._merge == 'left_only').sum()), only_archive=int((m._merge == 'right_only').sum()),
                 rating_changed=int((both.mag != both.mag_old).sum()),
                 score_current=score(V), score_archive=score(V_old),
                 max_row_diff=int(max(abs(a['ours'] - b['ours']) for a, b in zip(V, V_old) if a['diff_pct'] is not None)))

# ------------------------------------------------------------- extension: same method after 2013
def grids(thr): return annual(B, YEARS, thr)
G1 = grids(1); G2 = grids(2)
d = tot(G1, II) - tot(G1, I); GE, GW = argmax(d), argmin(d)   # our own east / west boxes
def ew(G, idx):
    e, w = G[idx][:, GE[0], GE[1]], G[idx][:, GW[0], GW[1]]
    return dict(n=int(len(idx)), east=round(float(e.mean()), 2), west=round(float(w.mean()), 2), **bootstrap_diff(e, w))
EXT = {}
for key, P3 in [('thru2024', III), ('thru2023', III_ex)]:
    EXT[key] = dict(
        years=[2014, 2024 if key == 'thru2024' else 2023], n_years=int(len(P3)),
        east_west={p: ew(G1, idx) for p, idx in [('I', I), ('II', II), ('III', P3)]},
        busiest_III=dict(box=box_name(argmax(G1[P3].mean(0))), per_year=round(float(G1[P3].mean(0).max()), 2)),
        field_sig_III_vs_II={f'f{t}': {k: v for k, v in field_significance(G, II, P3).items() if k != 'local'} for t, G in ((1, G1), (2, G2))},
        field_sig_III_vs_I={f'f{t}': {k: v for k, v in field_significance(G, I, P3).items() if k != 'local'} for t, G in ((1, G1), (2, G2))},
    )

import pandas as pd, scipy
DATA = dict(first_year=1954, last_year=A.last, f1_tracks=int(len(tracks)), f1_rows_with_segments=int(len(df)),
            f1_tracks_no_end_point=int(((tracks.elat == 0) | (tracks.elon == 0)).sum()),
            software=f"Python {sys.version.split()[0]}, numpy {np.__version__}, pandas {pd.__version__}, scipy {scipy.__version__}")
out = dict(data=DATA, source='SPC 1950-2024 all tornadoes (whole tracks + state segments)',
           method='tornado_core.py (independent, exact path-box intersection; paper counting rule)',
           n_tornadoes_f1=int(len(tracks)), GE=dict(idx=list(GE), box=box_name(GE)), GW=dict(idx=list(GW), box=box_name(GW)),
           score=score(V), data_check=CHECK, validation=V, field_sig=FS, extension=EXT)
os.makedirs(A.out, exist_ok=True)
json.dump(out, open(os.path.join(A.out, 'replication.json'), 'w'), indent=1)

# ------------------------------------------------------------- console report
print(f"(E)F1+ tornadoes 1954-{A.last}: {len(tracks)} ({len(df)} rows incl. state segments)   GE {box_name(GE)}   GW {box_name(GW)}")
print('score', score(V)); print('data check', CHECK, '\n')
print(f"{'group':20s} {'quantity':48s} {'paper':>7s} {'ours':>7s} {'diff':>6s}  box")
for v in V:
    dp = f"{v['diff_pct']:+.0f}%" if v['diff_pct'] is not None else ''
    print(f"{v['group']:20s} {v['what']:48s} {v['paper']:>7} {v['ours']:>7} {dp:>6s}  {v['box']}  ({v['place']})")
print()
for k, e in EXT.items():
    print(k, 'n_years', e['n_years'])
    for p, r in e['east_west'].items(): print(f"   {p:3s} east {r['east']:6.2f} west {r['west']:6.2f}  E-W {r['diff']:+.2f} 99% {r['ci99']}")
    for t, r in e['field_sig_III_vs_II'].items(): print(f"   III vs II {t}: N {r['N_pct']}% thr {r['threshold_pct']}%")
    for t, r in e['field_sig_III_vs_I'].items(): print(f"   III vs I  {t}: N {r['N_pct']}% thr {r['threshold_pct']}%")
