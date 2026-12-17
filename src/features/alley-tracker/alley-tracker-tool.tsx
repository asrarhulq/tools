"use client";

import { useCallback, useState } from "react";
import {
  CircleHelp,
  Database,
  FileText,
  RotateCcw,
  Table2,
} from "lucide-react";
import { toast } from "sonner";
import type { ToolWithHref } from "@/types/tool";
import { JsonLd } from "@/components/seo/json-ld";
import { softwareApplicationSchema } from "@/lib/json-ld";
import { PAPER_CREDIT, PROJECT, SUBMISSION } from "./config";
import type { BoxIdx, Selection, SeasonFilter } from "./lib/types";
import {
  boxBounds,
  boxShort,
  measureLabel,
  rangeLabel,
  seasonLabel,
} from "./lib/data";
import { SERIES } from "./lib/colors";
import { useAlleyData, useFieldSignificance, useIsDark } from "./state/hooks";
import { useAnalysis } from "./state/analysis";
import { GridMap } from "./ui/grid-map";
import { SeriesChart } from "./ui/series-chart";
import {
  AfterPanel,
  DataFilesPanel,
  EastWestPanel,
  GridTable,
  KeyFindings,
  PeriodStats,
  SeasonalPanel,
  ValidationPanel,
} from "./ui/panels";
import { HelpButton, Panel, Segmented, YearRangeSlider } from "./ui/primitives";
import { ShiftHero } from "./ui/shift-hero";
import { Control, OutcomeStrip, periodValue } from "./ui/simulator";
import { ReadingGuide, type GuideSection } from "./ui/reading-guide";

/**
 * Tornado Activity Shift Analysis, 1954–2024 — redoes the analysis of Agee et al.
 * (2016) from the raw NOAA tornado record, checks it against their published
 * numbers, and continues the same method past 2013. Lazy-loaded; the dataset
 * (~40 kB gzipped), the stats worker and jsPDF each load only when needed.
 */

const DEFAULT: Selection = {
  a: [1954, 1983],
  b: [1984, 2013],
  rating: "f1",
  measure: "c",
  season: "ALL",
  exclude2024: false,
  view: "diff",
  radiusKm: 300,
  box: [2, 7],
};

const PRESETS: { label: string; a: [number, number]; b: [number, number] }[] = [
  { label: "1954–83 vs 1984–2013", a: [1954, 1983], b: [1984, 2013] },
  { label: "1984–2013 vs 2014–24", a: [1984, 2013], b: [2014, 2024] },
  { label: "1954–83 vs 2014–24", a: [1954, 1983], b: [2014, 2024] },
];

export function AlleyTrackerTool({ tool }: { tool: ToolWithHref }) {
  const { data, error } = useAlleyData();
  const [sel, setSel] = useState<Selection>(DEFAULT);
  const [showTable, setShowTable] = useState(false);
  const [guide, setGuide] = useState<{
    open: boolean;
    section: GuideSection;
  }>({ open: false, section: "start" });
  const help = (section: GuideSection) => () =>
    setGuide({ open: true, section });
  const [busy, setBusy] = useState<"results" | "method" | null>(null);
  const dark = useIsDark();
  const an = useAnalysis(data, sel);
  const fs = useFieldSignificance(data, sel);
  const set = useCallback(
    <K extends keyof Selection>(k: K, v: Selection[K]) =>
      setSel((s) => ({ ...s, [k]: v })),
    [],
  );
  const unit = measureLabel(sel.rating, sel.measure);
  const col = dark ? SERIES.dark : SERIES.light;
  const sig = fs.status === "done" ? (fs.byTag[sel.season] ?? null) : null;

  const download = async () => {
    if (!data || fs.status !== "done") return;
    setBusy("results");
    try {
      const { generateReport } = await import("./lib/report");
      await generateReport({ data, sel, analysis: an, sigByTag: fs.byTag });
      toast.success("Results report downloaded");
    } catch (e) {
      console.error("[alley-tracker] report failed", e);
      toast.error("Could not build the PDF", { description: String(e) });
    } finally {
      setBusy(null);
    }
  };

  const downloadMethod = async () => {
    if (!data) return;
    setBusy("method");
    try {
      const { generateMethodReport } = await import("./lib/method-report");
      await generateMethodReport(data);
      toast.success("Method report downloaded");
    } catch (e) {
      console.error("[alley-tracker] method report failed", e);
      toast.error("Could not build the PDF", { description: String(e) });
    } finally {
      setBusy(null);
    }
  };

  const downloadCsv = () => {
    if (!data || !an.grid) return;
    const rows = [
      "iy,ix,lat_s,lat_n,lon_w,lon_e,mean_A,mean_B,B_minus_A,locally_significant",
    ];
    for (let iy = 0; iy < 8; iy++)
      for (let ix = 0; ix < 10; ix++) {
        const c = iy * 10 + ix;
        const b = boxBounds(data, [iy, ix]);
        rows.push(
          [
            iy,
            ix,
            b.s,
            b.n,
            b.w,
            b.e,
            an.grid.gA[c]!.toFixed(4),
            an.grid.gB[c]!.toFixed(4),
            an.grid.diff[c]!.toFixed(4),
            sig ? sig.local[c] : "",
          ].join(","),
        );
      }
    const header = `# ${PROJECT.title}; ${unit}; ${seasonLabel(sel.season)}; A=${rangeLabel(sel.a, sel.exclude2024)}; B=${rangeLabel(sel.b, sel.exclude2024)}; annual means per 2.5 deg box; method: ${PAPER_CREDIT.short}; data: SPC\n`;
    const url = URL.createObjectURL(
      new Blob([header + rows.join("\n")], { type: "text/csv" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `${PROJECT.fileStem}-grid-${sel.rating}${sel.measure}-${sel.season}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ready =
    data && an.grid && an.ring && an.box && an.eastWest && an.seasonal;

  const preset = PRESETS.findIndex(
    (p) =>
      sel.a[0] === p.a[0] &&
      sel.a[1] === p.a[1] &&
      sel.b[0] === p.b[0] &&
      sel.b[1] === p.b[1],
  );

  const ghostBtn =
    "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] px-3.5 py-2 text-sm font-medium text-[var(--color-foreground)] hover:bg-[var(--color-surface-2)] disabled:opacity-50";

  return (
    <div className="flex flex-col gap-5">
      <JsonLd data={softwareApplicationSchema(tool)} />

      {/* ── Title, author, downloads, credit ─────────────────── */}
      <header className="flex flex-col gap-4 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-foreground)] sm:text-3xl">
            {PROJECT.title}
          </h1>
          <p className="text-[15px] text-[var(--color-muted-foreground)]">
            {PROJECT.subtitle}
          </p>
          <p className="text-sm text-[var(--color-foreground)]">
            <span className="font-medium">{PROJECT.author}</span>
            <span className="text-[var(--color-muted-foreground)]">
              {" "}
              · {PROJECT.courseLine}, {PROJECT.university} ·{" "}
              {PROJECT.instructor}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={help("start")} className={ghostBtn}>
            <CircleHelp className="size-4" /> How to read
          </button>
          <a
            href={SUBMISSION.report}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-sm font-medium text-[var(--color-primary-foreground)] hover:opacity-90"
          >
            <FileText className="size-4" /> Report (PDF)
          </a>
          <a href="#data-files" className={ghostBtn}>
            <Database className="size-4" /> Data & files
          </a>
        </div>
        <p className="border-t border-[var(--color-border)] pt-3 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
          Based on {PAPER_CREDIT.authors} (2016),{" "}
          <a
            href={PAPER_CREDIT.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--color-foreground)] italic underline decoration-[var(--color-border)] underline-offset-2 hover:decoration-current"
          >
            {PAPER_CREDIT.title}
          </a>
          , {PAPER_CREDIT.journal}. {PAPER_CREDIT.note}
        </p>
      </header>

      {error ? <Panel>Could not load the dataset: {error}</Panel> : null}
      {!ready ? (
        <div className="h-[520px] animate-pulse rounded-[var(--radius)] bg-[var(--color-surface-2)]" />
      ) : (
        <>
          {/* client-only (rendered after the data loads), so its theme colours never mismatch the server HTML */}
          <ReadingGuide
            open={guide.open}
            section={guide.section}
            dark={dark}
            onClose={() => setGuide((g) => ({ ...g, open: false }))}
          />
          <ShiftHero data={data!} dark={dark} onHelp={help("map")} />
          <KeyFindings data={data!} />

          {/* ── Explore: outcome strip, controls on the side, map + chart ── */}
          <Panel
            title="Explore the data"
            action={
              <button
                type="button"
                onClick={() => setSel(DEFAULT)}
                className="inline-flex items-center gap-1 text-xs text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              >
                <RotateCcw className="size-3" /> Reset
              </button>
            }
          >
            <OutcomeStrip
              sig={sig}
              running={fs.status !== "done"}
              box={an.box!}
              boxName={boxShort(data!, sel.box)}
              ring={an.ring!}
              sel={sel}
              dark={dark}
            />

            <div className="mt-5 grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
              {/* controls */}
              <aside
                aria-label="Controls"
                className="h-fit rounded-lg border border-[var(--color-border)] p-4"
              >
                <Control
                  title="Period A"
                  value={periodValue(sel, "a")}
                  hint="Drag either end. Small ticks mark the paper’s periods."
                >
                  <YearRangeSlider
                    label="Period A"
                    value={sel.a}
                    min={data!.meta.years[0]}
                    max={data!.meta.years[1]}
                    color={col.a}
                    mark={[1954, 1983]}
                    onChange={(v) => set("a", v)}
                  />
                </Control>
                <Control title="Period B" value={periodValue(sel, "b")}>
                  <YearRangeSlider
                    label="Period B"
                    value={sel.b}
                    min={data!.meta.years[0]}
                    max={data!.meta.years[1]}
                    color={col.b}
                    mark={[1984, 2013]}
                    onChange={(v) => set("b", v)}
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {PRESETS.map((p, i) => (
                      <button
                        key={p.label}
                        type="button"
                        aria-pressed={preset === i}
                        onClick={() =>
                          setSel((s) => ({ ...s, a: p.a, b: p.b }))
                        }
                        className={
                          "rounded-full border px-2.5 py-0.5 text-xs " +
                          (preset === i
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-foreground)]"
                            : "border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]")
                        }
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </Control>
                <Control title="What to count">
                  <Segmented
                    label="What to count"
                    value={`${sel.rating}${sel.measure}`}
                    onChange={(v) =>
                      setSel((s) => ({
                        ...s,
                        rating: v.slice(0, 2) as Selection["rating"],
                        measure: v[2] as Selection["measure"],
                      }))
                    }
                    options={[
                      { value: "f1c", label: "(E)F1+" },
                      { value: "f2c", label: "(E)F2+" },
                      { value: "f1d", label: "Tornado days" },
                    ]}
                  />
                </Control>
                <Control title="Season">
                  <Segmented<SeasonFilter>
                    label="Season"
                    value={sel.season}
                    onChange={(v) => set("season", v)}
                    options={[
                      { value: "ALL", label: "All" },
                      { value: "DJF", label: "Win" },
                      { value: "MAM", label: "Spr" },
                      { value: "JJA", label: "Sum" },
                      { value: "SON", label: "Aut" },
                    ]}
                  />
                </Control>
                <Control
                  title="Distance from West Lafayette"
                  value={`${sel.radiusKm} km`}
                >
                  <input
                    type="range"
                    min={100}
                    max={500}
                    step={25}
                    value={sel.radiusKm}
                    onChange={(e) => set("radiusKm", +e.target.value)}
                    aria-label="Radius around West Lafayette in km"
                    className="w-full accent-[var(--color-primary)]"
                  />
                </Control>
                <Control title="Record year">
                  <label className="inline-flex items-center gap-2 text-sm text-[var(--color-foreground)]">
                    <input
                      type="checkbox"
                      checked={sel.exclude2024}
                      onChange={(e) => set("exclude2024", e.target.checked)}
                      className="size-3.5 accent-[var(--color-primary)]"
                    />
                    Leave out 2024
                  </label>
                </Control>
              </aside>

              {/* map, then the selected box's record */}
              <div className="flex min-w-0 flex-col gap-5">
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-[var(--color-muted-foreground)]">
                      {sel.view === "diff"
                        ? `${unit}: change per year, Period B minus Period A. Click a box.`
                        : `${unit} per year in Period ${sel.view.toUpperCase()}. Click a box.`}
                    </p>
                    <div className="flex items-center gap-2">
                      <HelpButton
                        onClick={help("map")}
                        label="How to read the map"
                      />
                      <Segmented<Selection["view"]>
                        label="Map view"
                        value={sel.view}
                        onChange={(v) => set("view", v)}
                        options={[
                          { value: "diff", label: "Change" },
                          { value: "a", label: "Period A" },
                          { value: "b", label: "Period B" },
                        ]}
                      />
                      <button
                        type="button"
                        onClick={() => setShowTable((t) => !t)}
                        aria-pressed={showTable}
                        title={showTable ? "Show as a map" : "Show as a table"}
                        className="rounded-md border border-[var(--color-border)] p-1.5 text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                      >
                        <Table2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                  {showTable ? (
                    <GridTable
                      data={data!}
                      values={
                        sel.view === "a"
                          ? an.grid!.gA
                          : sel.view === "b"
                            ? an.grid!.gB
                            : an.grid!.diff
                      }
                      unit={sel.view === "diff" ? `Change in ${unit}` : unit}
                    />
                  ) : (
                    <GridMap
                      data={data!}
                      sel={sel}
                      gA={an.grid!.gA}
                      gB={an.grid!.gB}
                      diff={an.grid!.diff}
                      ext={an.grid!.ext}
                      sig={sig}
                      dark={dark}
                      unit={unit}
                      onSelectBox={(b: BoxIdx) => set("box", b)}
                    />
                  )}
                </div>

                <div className="border-t border-[var(--color-border)] pt-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--color-foreground)]">
                      {`Year by year: ${boxShort(data!, sel.box)}`}
                    </h3>
                    <HelpButton
                      onClick={help("chart")}
                      label="How to read the bar chart"
                    />
                  </div>
                  <SeriesChart
                    s={an.box!}
                    dark={dark}
                    unit={unit}
                    exclude2024={sel.exclude2024}
                  />
                  <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
                    {`${unit} per year in the selected box. Lines show each period’s average.`}
                  </p>
                </div>
              </div>
            </div>
          </Panel>

          <DataFilesPanel
            data={data!}
            busy={busy}
            resultsReady={fs.status === "done"}
            onResults={download}
            onMethod={downloadMethod}
            onMapCsv={downloadCsv}
          />

          {/* ── Everything else, collapsed ───────────────────────── */}
          <details className="group rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <summary className="cursor-pointer text-[15px] font-semibold text-[var(--color-foreground)] select-none">
              More detail: paper check, after 2013, near Purdue, more statistics
            </summary>
            <div className="mt-4 grid items-start gap-5 xl:grid-cols-2">
              <ValidationPanel data={data!} onHelp={help("check")} />
              <div className="flex flex-col gap-5">
                <AfterPanel data={data!} />
                <Panel title="Near Purdue">
                  <p className="mb-3 text-sm text-[var(--color-muted-foreground)]">
                    {unit} passing within {sel.radiusKm} km of West Lafayette.
                  </p>
                  <PeriodStats s={an.ring!} sel={sel} dark={dark} />
                  <div className="mt-3">
                    <SeriesChart
                      s={an.ring!}
                      dark={dark}
                      unit={unit}
                      exclude2024={sel.exclude2024}
                    />
                  </div>
                </Panel>
              </div>
              <EastWestPanel
                data={data!}
                ge={an.eastWest!.ge}
                gw={an.eastWest!.gw}
                rows={an.eastWest!.rows}
                sel={sel}
                unit={unit}
              />
              <SeasonalPanel
                data={data!}
                rows={an.seasonal!}
                sigByTag={fs.status === "done" ? fs.byTag : null}
                active={sel.season}
                onPick={(s) => set("season", s)}
              />
            </div>
          </details>
        </>
      )}
    </div>
  );
}
