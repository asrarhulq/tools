import type { AlleyData } from "./types";
import { boxShort } from "./data";
import { CHECK_NOTES, CREDITS, PAPER_CREDIT, PROJECT } from "../config";
import { makePdf } from "./pdf-kit";

/**
 * Method report PDF: how every number in the tool was made, for a reader who
 * wants to check or reproduce it. Independent of the page selection: it
 * describes the fixed pipeline (tornado-analysis/scripts) and quotes the
 * figures that pipeline exported into the dataset, so it can never drift from
 * the data the page shows.
 */

const n0 = (v: number) => v.toLocaleString("en-US");
const f1 = (v: number) => v.toFixed(1);

export async function generateMethodReport(data: AlleyData): Promise<void> {
  const k = await makePdf();
  const d = data.paperCheck.data;
  const dc = data.paperCheck.dataCheck;
  const sc = data.paperCheck.score;
  const fsI = data.fieldSig.f1_II_vs_I,
    fsII = data.fieldSig.f2_II_vs_I;
  const x24 = data.extension.thru2024,
    x23 = data.extension.thru2023;

  k.y += 6;
  k.titleBlock(PROJECT.title, "Method report: how the numbers were made");
  k.creditBox();

  k.heading("1. Purpose");
  k.para(
    `The tool repeats the analysis of ${PAPER_CREDIT.short} from the raw NOAA tornado record, checks the result against every number the paper publishes, and then applies the same method to 2014–2024. This report states each step precisely enough to reproduce it, and lists where our numbers differ from the paper's.`,
  );

  k.heading("2. Data");
  k.bullet(
    `Source: NOAA/NWS Storm Prediction Center (SPC) Severe Weather Database, file 1950–2024_all_tornadoes.csv (public domain).`,
  );
  k.bullet(
    `Years ${d.first_year}–${d.last_year}. 1950–53 are left out, as in the paper, because they are not considered part of the consistent modern record.`,
  );
  k.bullet(
    `Only tornadoes rated (E)F1 or stronger are used; (E)F0 and unrated (EF-U) tornadoes are dropped. "Significant" means (E)F2 or stronger. This leaves ${n0(d.f1_tracks)} tornadoes.`,
  );
  k.bullet(
    `Each tornado has a start point and, where recorded, an end point. ${n0(d.f1_tracks_no_end_point)} of them (${f1((100 * d.f1_tracks_no_end_point) / d.f1_tracks)}%, mostly before the 1990s) have no end point and count in their start box only.`,
  );
  if (dc)
    k.lead(
      "Data check.",
      `The authors would have used the SPC file as published in 2015 (1950–2014_torn.csv, retrieved from the Internet Archive). For 1954–2013 it holds ${n0(dc.f1_tracks_archive)} (E)F1+ tornadoes against ${n0(dc.f1_tracks_current)} in the current file: ${dc.only_current} records exist only in the current file, ${dc.only_archive} only in the old one, and ${dc.rating_changed} have a changed rating. Running the full comparison on the old file changes ${dc.max_row_diff === 0 ? "none" : `at most ${dc.max_row_diff}`} of the compared numbers, so database revisions do not explain the differences from the paper.`,
      10,
    );

  k.heading("3. Grid and counting");
  k.bullet(
    "Domain 30–50°N, 80–105°W, cut into 2.5° × 2.5° boxes (8 rows × 10 columns = 80 boxes), the resolution of the NCEP–NCAR reanalysis, as in the paper.",
  );
  k.bullet(
    "A tornado is counted once in every box that its straight line from start to end starts in, ends in or crosses. We find these boxes exactly, by cutting the line at every grid line it crosses.",
  );
  k.bullet(
    "Counting rule: " +
      CHECK_NOTES.counting.replace(/^Counting rule: /, "") +
      ` In numbers: ${n0(d.f1_rows_with_segments)} lines for ${n0(d.f1_tracks)} tornadoes.`,
  );
  k.bullet(
    "Tornado days: a box has a tornado day when at least one qualifying tornado touches it on that calendar date (local standard time, as recorded by SPC). This removes the weight of big outbreak days.",
  );
  k.bullet(
    "Seasons: winter = December–February (December stays in its own year), spring = March–May, summer = June–August, autumn = September–November.",
  );

  k.heading("4. Periods");
  k.para(
    "Period I is 1954–1983 and Period II is 1984–2013, the paper's cold and warm periods. Period III is 2014–2024, our extension. Because Period III is shorter, all comparisons use yearly averages rather than totals. 2024 was a record year, so Period III is also shown without it (2014–2023).",
  );

  k.heading("5. Statistics");
  k.lead(
    "Field significance.",
    "Following Elmore et al. (2006), as the paper does: each box's change in yearly average between two periods is tested with a moving-block bootstrap (blocks of 5 years, 10,000 resamples, two-sided, α = 0.05). The share of boxes that change significantly is then compared with a threshold from a Monte Carlo test (Livezey and Chen 1983): 10,000 times, a random normal series is correlated with every box's yearly series, and the threshold is the 95th percentile of the share of boxes that correlate significantly by chance. If the real share is above the threshold, the change across the map is called real.",
    10,
  );
  k.lead(
    "East box against west box.",
    "As in the paper's Fig. 12: one year is drawn at random from each box, the difference (east minus west) is taken, 30 such differences are averaged, and this is repeated 10,000 times. The middle 99% of those averages gives the confidence interval. The east box is the box with the largest increase from Period I to II, and the west box the one with the largest decrease.",
    10,
  );
  k.lead(
    "Single boxes and the Purdue ring.",
    "Yearly averages and their difference get 95% intervals from 10,000 ordinary bootstrap resamples. All resampling uses fixed random seeds, so the same selection always gives the same numbers.",
    10,
  );

  k.heading("6. Check against the paper");
  k.para(
    `We compared ${sc.n} published counts with ours, each at the box the paper names. ${sc.within10} are within 10% and ${sc.within5} within 5%; the average gap is ${f1(sc.mean_abs_pct)}%. Field significance: (E)F1+ ${f1(fsI.N_pct)}% of boxes against the paper's 27.5% (threshold ${f1(fsI.threshold_pct)}%, paper 8.75%); (E)F2+ ${f1(fsII.N_pct)}% against 37.5%. Both are field significant, as in the paper. The full table is in the results report.`,
  );
  k.para("Known differences:", 10.5, "bold", 1);
  k.bullet(
    "Central Tennessee tornado days: " +
      CHECK_NOTES.unreproduced.replace(/^Not reproduced: /, ""),
  );
  k.bullet(
    "State totals for Oklahoma, 1954–83: we count 1,193 (E)F1+ tornadoes; the paper gives 1,096. The paper says its state totals came from a preliminary count that it does not show, so the method behind them is unknown.",
  );
  k.bullet(
    "The Monte Carlo threshold comes out at 10% (8 of 80 boxes) against the paper's 8.75% (7 of 80). One box either way does not change the verdict.",
  );

  k.heading("7. After 2013");
  k.para(
    `East box ${boxShort(data, data.meta.GE)} (central Tennessee) and west box ${boxShort(data, data.meta.GW)} (southern Oklahoma), (E)F1+ tornadoes per year:`,
  );
  const ew = x24.east_west;
  k.table(
    ["Box", "1954–83", "1984–2013", "2014–24", "2014–23"],
    [
      [
        "East",
        f1(ew.I.east),
        f1(ew.II.east),
        f1(ew.III.east),
        f1(x23.east_west.III.east),
      ],
      [
        "West",
        f1(ew.I.west),
        f1(ew.II.west),
        f1(ew.III.west),
        f1(x23.east_west.III.west),
      ],
    ],
    { fontSize: 9.5, colW: [k.TW - 88, 22, 22, 22, 22] },
  );
  k.para(
    `Only ${x24.n_years} years have passed, about two 5-year blocks, so the field test for Period III against Period II is descriptive only.`,
    10,
  );

  k.heading("8. Limitations");
  for (const s of [
    "Counting a state-crossing tornado twice follows the paper but inflates boxes near state lines. The tool's maps use the same rule so that they stay comparable with the paper.",
    "Straight start-to-end lines stand in for real, curved tornado paths, and 37% of tornadoes (most of them before 1990) have no end point.",
    "Reporting has changed over time: more people, radar from the 1990s and the Enhanced Fujita scale from 2007 all affect counts. Leaving out (E)F0 reduces but does not remove this.",
    "A 2.5° box is large (about 250 km across), so a box describes a region, not a town.",
  ])
    k.bullet(s);

  k.heading("9. Reproducing the numbers");
  k.para(
    `The analysis is in Python (${d.software}), in the folder tornado-analysis/scripts: tornado_core.py (loading, grid, counting, statistics), replicate.py (the check against the paper and the extension) and export_web.py (the summary file the tool reads). The command scripts/run_all.sh runs everything from the SPC file. The tool recomputes its statistics in the browser with the same methods, so any pair of periods can be compared.`,
  );

  k.heading("10. Credits and licences");
  for (const c of CREDITS) k.lead(`${c.what}.`, c.terms, 9.5, 1.8);

  k.references();
  k.finish("method report", `${PROJECT.fileStem}-method-report.pdf`);
}
