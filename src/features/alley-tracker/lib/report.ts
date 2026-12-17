import type { jsPDF as JsPDF } from "jspdf";
import type { AlleyData, BoxIdx, Selection } from "./types";
import type { FieldSigResult } from "./stats";
import type { Analysis, SeriesStats } from "../state/analysis";
import {
  NX,
  NY,
  boxShort,
  measureLabel,
  rangeLabel,
  seasonLabel,
} from "./data";
import { MAP_H, MAP_W, project, ringPolygon } from "./geo";
import { PDF, lerpStops } from "./colors";
import { CHECK_NOTES, PAPER_CREDIT, PROJECT } from "../config";
import { M, MUTED, makePdf } from "./pdf-kit";

/**
 * Results report PDF for the current selection, generated fully client-side.
 * Every figure is drawn as vectors from the same numbers the page shows, so
 * the report and the page always agree. The companion method report (how
 * everything was computed) is lib/method-report.ts; both share lib/pdf-kit.
 */

export interface ReportInput {
  data: AlleyData;
  sel: Selection;
  analysis: Analysis;
  sigByTag: Record<string, FieldSigResult>;
}

function rgb(h: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];
}
const f = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : "–");
const sg = (v: number, d = 2) => (v > 0 ? "+" : "") + f(v, d);

export async function generateReport(inp: ReportInput): Promise<void> {
  const { data, sel, analysis: an, sigByTag } = inp;
  const g = an.grid!,
    ring = an.ring!,
    seasonal = an.seasonal!;
  const sig = sigByTag[sel.season];
  const unit = measureLabel(sel.rating, sel.measure);
  const A = rangeLabel(sel.a, sel.exclude2024),
    B = rangeLabel(sel.b, sel.exclude2024);

  const k = await makePdf();
  const { doc, W, TW } = k;

  // ── Title + summary ──────────────────────────────────────────────────
  k.y += 6;
  k.titleBlock(PROJECT.title, PROJECT.subtitle);
  k.creditBox();

  const rows = data.validation;
  const comp = rows.filter((r) => r.diff_pct !== null);
  const close = comp.filter((r) => Math.abs(r.diff_pct!) <= 10).length;
  const x24 = data.extension.thru2024,
    x23 = data.extension.thru2023;
  const ew = x24.east_west;
  k.heading("Summary");
  for (const [h, s] of [
    [
      "1. Tornado Alley moved east.",
      `Starting from the raw NOAA tornado record, our own code finds the shift the paper reports. In the central Tennessee box, (E)F1+ tornadoes went from ${f(ew.I.east, 1)} to ${f(ew.II.east, 1)} a year between 1954–83 and 1984–2013; in the southern Oklahoma box they fell from ${f(ew.I.west, 1)} to ${f(ew.II.west, 1)}.`,
    ],
    [
      "2. It matches the paper.",
      `${close} of ${comp.length} numbers published by ${PAPER_CREDIT.short} are matched within 10%, and the field-significance test gives the same verdict.`,
    ],
    [
      "3. It still holds after 2013.",
      `With the same method, 2014–2024 gives ${f(ew.III.east, 1)} a year in the east box against ${f(ew.III.west, 1)} in the west box (${f(x23.east_west.III.east, 1)} vs ${f(x23.east_west.III.west, 1)} without the record year 2024). The gap has held but not grown.`,
    ],
  ])
    k.lead(h!, s!, 10.5, 2.5);
  k.heading("How to read this report", 2);
  for (const b of [
    "Map (Figure 1): the study area is cut into 2.5° squares (about 250 km across). Red squares had more tornadoes a year in the later period, blue squares fewer. A dot means the change is bigger than chance would give (95% confidence). Solid frame: biggest rise; dashed frame: biggest drop; star: West Lafayette.",
    "Bar chart (Figure 2): one bar per year; blue = first period, orange = second, grey = neither. Each black line is that period's yearly average.",
    "Paper check (Section 2): each number printed by Agee et al. (2016) next to the same number from our code; the last column is how far apart they are.",
    "(E)F1+ = tornadoes rated 1 or higher on the (Enhanced) Fujita scale; (E)F2+ = significant tornadoes. A tornado day is a day with at least one tornado in a square.",
  ])
    k.bullet(b, 9.5);
  k.para(
    "How every number was computed is set out in the separate method report (download it from the tool).",
    9.5,
    "italic",
  );

  // ── 1. The map for this selection ────────────────────────────────────
  k.newPage();
  k.heading("1. Your selection");
  k.para(
    `${unit}, ${seasonLabel(sel.season).toLowerCase()}: ${B} compared with ${A}.`,
  );
  const mapW = TW * 0.78,
    mapH = (mapW * MAP_H) / MAP_W;
  drawMap(doc, data, sel, g.diff, sig ?? null, (W - mapW) / 2, k.y, mapW);
  k.y += mapH + 6;
  drawDivLegend(doc, (W - 80) / 2, k.y, 80, Math.max(...g.diff.map(Math.abs)));
  k.y += 9;
  k.caption(
    "Figure 1. Change per year in each 2.5° box (red = more, blue = fewer). Dots = significant change. Solid frame = biggest rise, dashed = biggest drop. Star = West Lafayette.",
  );
  if (sig)
    k.para(
      `${f(sig.N, 0)}% of the boxes changed significantly; chance alone would give up to ${f(sig.threshold, 0)}%. The shift is ${sig.fieldSignificant ? "real (field significant)" : "not distinguishable from chance"}.`,
    );
  k.table(
    ["Season", "Biggest rise / yr", "Biggest drop / yr", "Real shift?"],
    seasonal.map((r) => [
      seasonLabel(r.season),
      `${sg(r.incVal, 1)}  (${boxShort(data, r.inc)})`,
      `${sg(r.decVal, 1)}  (${boxShort(data, r.dec)})`,
      sigByTag[r.season]
        ? sigByTag[r.season]!.fieldSignificant
          ? "yes"
          : "no"
        : "-",
    ]),
    { fontSize: 8.5 },
  );

  // ── 2. Check against the paper ───────────────────────────────────────
  k.newPage();
  k.heading(`2. Check against ${PAPER_CREDIT.short}`);
  k.para(
    `${close} of ${comp.length} published numbers within 10%. Larger gaps are listed, not hidden.`,
  );
  const dc = data.paperCheck.dataCheck;
  for (const n of [
    CHECK_NOTES.counting,
    ...(dc && dc.max_row_diff === 0 ? [CHECK_NOTES.data] : []),
    CHECK_NOTES.unreproduced,
  ])
    k.para(n, 9, "normal", 1.5);
  k.table(
    ["Published number", "Paper", "Ours", "Diff."],
    rows.map((r) => [
      `${r.group}: ${r.what}`,
      r.paper,
      r.ours,
      r.diff_pct === null
        ? ""
        : `${r.diff_pct > 0 ? "+" : ""}${f(r.diff_pct, 0)}%`,
    ]),
    { fontSize: 8, colW: [TW - 60, 20, 20, 20] },
  );

  // ── 3. After 2013 ────────────────────────────────────────────────────
  k.newPage();
  k.heading("3. Same method after 2013");
  const ahead = (r: { ci99: number[] }) =>
    r.ci99[0]! > 0 ? "yes" : "not quite";
  k.table(
    ["(E)F1+ tornadoes per year", "1954–83", "1984–2013", "2014–24", "2014–23"],
    [
      [
        "East box (central Tennessee)",
        f(ew.I.east, 1),
        f(ew.II.east, 1),
        f(ew.III.east, 1),
        f(x23.east_west.III.east, 1),
      ],
      [
        "West box (southern Oklahoma)",
        f(ew.I.west, 1),
        f(ew.II.west, 1),
        f(ew.III.west, 1),
        f(x23.east_west.III.west, 1),
      ],
    ],
    { fontSize: 9, colW: [TW - 88, 22, 22, 22, 22] },
  );
  k.para(
    `East box still ahead at 99% confidence: ${ahead(ew.III)} (to 2024), ${ahead(x23.east_west.III)} (to 2023). Map still differs from 1954–83 (field test): ${x24.field_sig_III_vs_I.f1.field_significant ? "yes" : "no"}. Only ${x24.n_years} years so far, so this is a first look.`,
  );

  k.heading(`4. Near Purdue (within ${sel.radiusKm} km of West Lafayette)`);
  drawBars(doc, M, k.y, TW, 46, ring, sel);
  k.y += 50;
  k.caption(
    `Figure 2. ${unit} per year. Blue = ${A}, orange = ${B}; lines = averages.`,
  );
  k.para(
    `Average ${f(ring.a.mean, 1)} per year in ${A} and ${f(ring.b.mean, 1)} in ${B} (change ${sg(ring.diff.diff, 1)}; ${ring.diff.ci95[0] > 0 || ring.diff.ci95[1] < 0 ? "significant" : "not significant"} at 95%).`,
  );

  k.references();
  k.finish(
    "results",
    `${PROJECT.fileStem}-results-${sel.a[0]}-${sel.a[1]}_vs_${sel.b[0]}-${sel.b[1]}.pdf`,
  );
}

// ───────────────────────────────────────────────────── vector figures

function drawMap(
  doc: JsPDF,
  data: AlleyData,
  sel: Selection,
  diff: Float64Array,
  sig: FieldSigResult | null,
  x0: number,
  y0: number,
  w: number,
) {
  const s = w / MAP_W;
  const P = (lon: number, lat: number): [number, number] => {
    const [px, py] = project(lon, lat);
    return [x0 + px * s, y0 + py * s];
  };
  const { lat0, lon0, d } = data.meta.grid;
  const maxAbs = Math.max(...diff.map(Math.abs)) || 1;
  for (let iy = 0; iy < NY; iy++)
    for (let ix = 0; ix < NX; ix++) {
      const [ax, ay] = P(lon0 + d * ix, lat0 + d * (iy + 1));
      const [bx, by] = P(lon0 + d * (ix + 1), lat0 + d * iy);
      const v = diff[iy * NX + ix]!;
      doc.setFillColor(
        ...rgb(
          lerpStops(
            v >= 0 ? [...PDF.div.pos] : [...PDF.div.neg],
            Math.abs(v) / maxAbs,
          ),
        ),
      );
      doc.rect(ax + 0.15, ay + 0.15, bx - ax - 0.3, by - ay - 0.3, "F");
      if (sig?.local[iy * NX + ix]) {
        // one dot per significant box, as on the page
        doc.setFillColor(20, 20, 20);
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.2);
        doc.circle((ax + bx) / 2, (ay + by) / 2, 0.75, "FD");
      }
    }
  doc.setDrawColor(110, 110, 110);
  doc.setLineWidth(0.15);
  // state outlines, clipped to the grid (Liang–Barsky on lon/lat)
  const W0 = lon0,
    E0 = lon0 + d * NX,
    S0 = lat0,
    N0 = lat0 + d * NY;
  const clip = (x0: number, y0: number, x1: number, y1: number) => {
    let t0 = 0,
      t1 = 1;
    const dx = x1 - x0,
      dy = y1 - y0;
    for (const [p, q] of [
      [-dx, x0 - W0],
      [dx, E0 - x0],
      [-dy, y0 - S0],
      [dy, N0 - y0],
    ] as const) {
      if (p === 0) {
        if (q < 0) return null;
      } else {
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
      }
    }
    return t0 > t1
      ? null
      : [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy];
  };
  for (const l of data.outline) {
    for (let i = 2; i < l.length; i += 2) {
      const c = clip(l[i - 2]!, l[i - 1]!, l[i]!, l[i + 1]!);
      if (!c) continue;
      const [ax, ay] = P(c[0]!, c[1]!);
      const [bx, by] = P(c[2]!, c[3]!);
      doc.line(ax, ay, bx, by);
    }
  }
  const frame = (b: BoxIdx, dash: boolean) => {
    const [ax, ay] = P(lon0 + d * b[1], lat0 + d * (b[0] + 1));
    const [bx, by] = P(lon0 + d * (b[1] + 1), lat0 + d * b[0]);
    doc.setDrawColor(10, 10, 10);
    doc.setLineWidth(0.6);
    if (dash) doc.setLineDashPattern([1.2, 0.8], 0);
    doc.rect(ax + 0.4, ay + 0.4, bx - ax - 0.8, by - ay - 0.8, "S");
    doc.setLineDashPattern([], 0);
  };
  let inc = 0,
    dec = 0;
  for (let c = 1; c < 80; c++) {
    if (diff[c]! > diff[inc]!) inc = c;
    if (diff[c]! < diff[dec]!) dec = c;
  }
  frame([Math.floor(inc / NX), inc % NX], false);
  frame([Math.floor(dec / NX), dec % NX], true);
  const c = data.meta.center;
  const ring = ringPolygon(c.lat, c.lon, sel.radiusKm, 96).map(([px, py]) => [
    x0 + px * s,
    y0 + py * s,
  ]);
  doc.setDrawColor(10, 10, 10);
  doc.setLineWidth(0.35);
  doc.setLineDashPattern([1.5, 1], 0);
  for (let i = 1; i < ring.length; i++)
    doc.line(ring[i - 1]![0]!, ring[i - 1]![1]!, ring[i]![0]!, ring[i]![1]!);
  doc.setLineDashPattern([], 0);
  const [cx, cy] = P(c.lon, c.lat);
  doc.setFillColor(207, 185, 145);
  doc.setDrawColor(10, 10, 10);
  doc.setLineWidth(0.25);
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      r = i % 2 ? 0.9 : 2.1;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  doc.lines(
    pts.slice(1).map((p, i) => [p[0]! - pts[i]![0]!, p[1]! - pts[i]![1]!]),
    pts[0]![0],
    pts[0]![1],
    [1, 1],
    "FD",
    true,
  );
  // axes labels
  doc.setFont("times", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  for (const lat of [30, 35, 40, 45, 50]) {
    const [px, py] = P(-105, lat);
    doc.text(`${lat}°N`, px - 1, py + 1, { align: "right" });
  }
  for (const lon of [-100, -95, -90, -85, -80]) {
    const [px, py] = P(lon, 30);
    doc.text(`${-lon}°W`, px, py + 3.5, { align: "center" });
  }
}

function drawDivLegend(
  doc: JsPDF,
  x: number,
  y: number,
  w: number,
  max: number,
) {
  const n = 40;
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1;
    doc.setFillColor(
      ...rgb(
        lerpStops(t >= 0 ? [...PDF.div.pos] : [...PDF.div.neg], Math.abs(t)),
      ),
    );
    doc.rect(x + (i * w) / n, y, w / n + 0.05, 2.5, "F");
  }
  doc.setFont("times", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(sg(-max, 1), x - 1, y + 2.2, { align: "right" });
  doc.text(sg(max, 1), x + w + 1, y + 2.2);
  doc.text("change per year (B − A)", x + w / 2, y + 6, { align: "center" });
}

function drawBars(
  doc: JsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  s: SeriesStats,
  sel: Selection,
) {
  const n = s.years.length;
  const ymax = Math.max(1, ...s.values) * 1.08;
  const L = 9;
  const bw = (w - L) / n;
  const Y = (v: number) => y + h - 5 - (v / ymax) * (h - 8);
  const inA = new Set(s.idxA),
    inB = new Set(s.idxB);
  doc.setFont("times", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  for (const t of [0, ymax / 2, ymax].map((v) => Math.round(v))) {
    doc.setDrawColor(215, 215, 215);
    doc.setLineWidth(0.1);
    doc.line(x + L, Y(t), x + w, Y(t));
    doc.text(String(t), x + L - 1.5, Y(t) + 1, { align: "right" });
  }
  s.values.forEach((v, i) => {
    const yr = s.years[i]!;
    const bx = x + L + i * bw;
    const excluded = sel.exclude2024 && yr === 2024;
    const col = inB.has(i) ? PDF.b : inA.has(i) ? PDF.a : "#c8c6c0";
    if (excluded) {
      doc.setDrawColor(120, 120, 120);
      doc.setLineWidth(0.15);
      doc.rect(bx + 0.1, Y(v), bw - 0.2, Y(0) - Y(v), "S");
    } else {
      doc.setFillColor(...rgb(col));
      doc.rect(bx + 0.1, Y(v), Math.max(0.1, bw - 0.2), Y(0) - Y(v), "F");
    }
    if (yr % 10 === 0)
      doc.text(String(yr), bx + bw / 2, y + h, { align: "center" });
  });
  const mean = (
    idx: number[],
    m: { mean: number; ci95: [number, number] },
    col: string,
  ) => {
    if (!idx.length) return;
    const a = x + L + Math.min(...idx) * bw,
      b = x + L + (Math.max(...idx) + 1) * bw;
    doc.setDrawColor(...rgb(col));
    doc.setLineWidth(0.15);
    doc.setLineDashPattern([0.6, 0.6], 0);
    doc.line(a, Y(m.ci95[0]), b, Y(m.ci95[0]));
    doc.line(a, Y(m.ci95[1]), b, Y(m.ci95[1]));
    doc.setLineDashPattern([], 0);
    doc.setDrawColor(20, 20, 20);
    doc.setLineWidth(0.5);
    doc.line(a, Y(m.mean), b, Y(m.mean));
  };
  mean(s.idxA, s.a, PDF.a);
  mean(s.idxB, s.b, PDF.b);
  doc.setDrawColor(20, 20, 20);
  doc.setLineWidth(0.2);
  doc.line(x + L, Y(0), x + w, Y(0));
}
