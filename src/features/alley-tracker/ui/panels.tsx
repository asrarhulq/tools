"use client";

import { Fragment, useState } from "react";
import {
  BookOpen,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  FolderArchive,
  Loader2,
  Table2,
} from "lucide-react";
import type { AlleyData, BoxIdx, Selection, ValidationRow } from "../lib/types";
import type { FieldSigResult } from "../lib/stats";
import type { EastWestRow, SeasonRow, SeriesStats } from "../state/analysis";
import { NX, NY, boxShort, rangeLabel, seasonLabel } from "../lib/data";
import { SERIES } from "../lib/colors";
import {
  CHECK_NOTES,
  CREDITS,
  DATA_SOURCE,
  NOTEBOOK,
  SUBMISSION,
  PAPER_CREDIT,
  REFERENCES,
} from "../config";
import { HelpButton, Panel, Swatch, fmt, fmtCI, signed } from "./primitives";
import { cn } from "@/lib/utils";

/**
 * Panels for the simplified page: one verdict line for field significance,
 * a short A-vs-B stat row, the paper check, and the post-2013 extension.
 * Detailed tables (east/west, seasons) live in a collapsed "More" section.
 */

// ───────────────────────────────────────────────────── verdict line

export function Verdict({
  sig,
  running,
}: {
  sig: FieldSigResult | null;
  running: boolean;
}) {
  if (!sig || running)
    return (
      <p className="text-sm text-[var(--color-muted-foreground)]">
        Testing significance…
      </p>
    );
  return (
    <p className="text-sm text-[var(--color-foreground)]">
      <span
        className={cn(
          "mr-1.5 inline-block rounded px-1.5 py-0.5 text-xs font-semibold",
          sig.fieldSignificant
            ? "bg-[var(--color-ok)]/15 text-[var(--color-ok)]"
            : "bg-[var(--color-warn)]/15 text-[var(--color-warn)]",
        )}
      >
        {sig.fieldSignificant ? "Real shift" : "Could be chance"}
      </span>
      {fmt(sig.N, 0)}% of boxes changed significantly (chance alone: up to{" "}
      {fmt(sig.threshold, 0)}%).
    </p>
  );
}

// ───────────────────────────────────────────────────── A vs B, as a sentence

/**
 * "6.1 a year in 1954–1983 → 12.9 in 1984–2013 · up 6.8, significant".
 * One readable line instead of three number tiles.
 */
export function PeriodStats({
  s,
  sel,
  dark,
}: {
  s: SeriesStats;
  sel: Selection;
  dark: boolean;
}) {
  const col = dark ? SERIES.dark : SERIES.light;
  const sig = s.diff.ci95[0] > 0 || s.diff.ci95[1] < 0;
  const up = s.diff.diff >= 0;
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-[var(--color-foreground)]">
      <span className="inline-flex items-baseline gap-1.5">
        <Swatch color={col.a} className="self-center" />
        <Num>{fmt(s.a.mean, 1)}</Num>
        <span className="text-[var(--color-muted-foreground)]">
          a year in {rangeLabel(sel.a, sel.exclude2024)}
        </span>
      </span>
      <span aria-hidden className="text-[var(--color-muted-foreground)]">
        →
      </span>
      <span className="inline-flex items-baseline gap-1.5">
        <Swatch color={col.b} className="self-center" />
        <Num>{fmt(s.b.mean, 1)}</Num>
        <span className="text-[var(--color-muted-foreground)]">
          in {rangeLabel(sel.b, sel.exclude2024)}
        </span>
      </span>
      <span
        className={cn(
          "rounded px-1.5 py-0.5 text-xs font-medium",
          sig
            ? "bg-[var(--color-ok)]/12 text-[var(--color-ok)]"
            : "bg-[var(--color-surface-2)] text-[var(--color-muted-foreground)]",
        )}
      >
        {up ? "up" : "down"} {fmt(Math.abs(s.diff.diff), 1)} ·{" "}
        {sig ? "significant" : "could be chance"}
      </span>
    </div>
  );
}

function Num({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-base font-semibold tabular-nums">{children}</span>
  );
}

// ───────────────────────────────────────────────────── key findings

/** The three take-aways, one headline number each, above everything else. */
export function KeyFindings({ data }: { data: AlleyData }) {
  const ew = data.extension.thru2024.east_west;
  const rows = data.validation.filter((r) => r.diff_pct !== null);
  const close = rows.filter((r) => Math.abs(r.diff_pct!) <= 10).length;
  const card =
    "flex flex-col gap-2 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4";
  const line = (place: string, a: number, b: number) => (
    <div className="flex items-baseline justify-between gap-2 text-sm">
      <span className="text-[var(--color-muted-foreground)]">{place}</span>
      <span className="tabular-nums">
        {fmt(a, 1)}{" "}
        <span className="text-[var(--color-muted-foreground)]">→</span>{" "}
        <strong className="font-semibold">{fmt(b, 1)}</strong>
      </span>
    </div>
  );
  return (
    <section aria-label="Key findings" className="grid gap-3 md:grid-cols-3">
      <div className={card}>
        <h2 className="font-semibold text-[var(--color-foreground)]">
          Tornado Alley moved east
        </h2>
        <p className="text-xs text-[var(--color-muted-foreground)]">
          (E)F1+ tornadoes a year, 1954–83 → 1984–2013
        </p>
        {line("Central Tennessee", ew.I.east, ew.II.east)}
        {line("Southern Oklahoma", ew.I.west, ew.II.west)}
      </div>
      <div className={card}>
        <h2 className="font-semibold text-[var(--color-foreground)]">
          My numbers match the paper
        </h2>
        <p className="text-3xl font-semibold text-[var(--color-foreground)] tabular-nums">
          {close}
          <span className="text-lg text-[var(--color-muted-foreground)]">
            {" "}
            of {rows.length}
          </span>
        </p>
        <p className="text-xs text-[var(--color-muted-foreground)]">
          published numbers reproduced within 10%
        </p>
      </div>
      <div className={card}>
        <h2 className="font-semibold text-[var(--color-foreground)]">
          Still true after 2013
        </h2>
        <p className="text-xs text-[var(--color-muted-foreground)]">
          (E)F1+ tornadoes a year, 2014–2024
        </p>
        {line("Central Tennessee", ew.II.east, ew.III.east)}
        {line("Southern Oklahoma", ew.II.west, ew.III.west)}
        <p className="text-xs text-[var(--color-muted-foreground)]">
          First number: 1984–2013. The gap has held, not grown.
        </p>
      </div>
    </section>
  );
}

// ───────────────────────────────────────────────────── check against the paper

function Match({ r }: { r: ValidationRow }) {
  if (r.diff_pct === null) return null;
  const d = Math.abs(r.diff_pct);
  const [label, cls] =
    d <= 10
      ? ["✓", "text-[var(--color-ok)]"]
      : d <= 25
        ? ["≈", "text-[var(--color-warn)]"]
        : ["✗", "text-[var(--color-danger,#c2410c)]"];
  return (
    <span className={cn("font-semibold", cls)} title={`${r.diff_pct}%`}>
      {label}
    </span>
  );
}

/** "F2+ tornado days" -> "(E)F2+ tornado days"; "MAM F1+ tornadoes" -> "Spring, (E)F1+ tornadoes". */
function groupLabel(g: string) {
  const season: Record<string, string> = {
    DJF: "Winter",
    MAM: "Spring",
    JJA: "Summer",
    SON: "Autumn",
  };
  const m = g.match(/^(DJF|MAM|JJA|SON) (.*)$/);
  const core = (m ? m[2]! : g).replace(/\bF(\d)\+/, "(E)F$1+");
  return m ? `${season[m[1]!]}, ${core}` : core;
}

export function ValidationPanel({
  data,
  onHelp,
}: {
  data: AlleyData;
  onHelp: () => void;
}) {
  const [all, setAll] = useState(false);
  const rows = data.validation.filter((r) => r.diff_pct !== null);
  const close = rows.filter((r) => Math.abs(r.diff_pct!) <= 10).length;
  // The paper's headline numbers (Sec. 2a and 4), plus the two we could not reproduce.
  const key = rows.filter(
    (r) =>
      /^(F1\+|F2\+) tornado(es| days)$/.test(r.group) &&
      /SE Oklahoma|Northern Alabama, Period II|Eastern Oklahoma, Period I$|Busiest box|Central Tennessee change/.test(
        r.what,
      ),
  );
  const shown = all ? rows : key;
  const fs = data.fieldSig;
  const dc = data.paperCheck.dataCheck;
  return (
    <Panel
      title="Check against the paper (1954–2013)"
      action={
        <HelpButton onClick={onHelp} label="How to read the paper check" />
      }
    >
      <p className="mb-3 text-sm text-[var(--color-foreground)]">
        <strong className="font-semibold">
          {close} of {rows.length}
        </strong>{" "}
        numbers published by {PAPER_CREDIT.short} come out within 10% of mine.
        Like the paper, I find the change across the map is real.
      </p>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-[var(--color-muted-foreground)]">
          <tr className="border-b border-[var(--color-border)]">
            <th className="py-1.5 pr-2 font-medium">Number</th>
            <th className="pr-3 text-right font-medium">Paper</th>
            <th className="pr-3 text-right font-medium">Mine</th>
            <th className="w-8 text-center font-medium">Match</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => {
            const head = i === 0 || shown[i - 1]!.group !== r.group;
            return (
              <Fragment key={r.group + r.what}>
                {head && (
                  <tr>
                    <td
                      colSpan={4}
                      className="pt-3 pb-1 text-xs font-medium text-[var(--color-muted-foreground)]"
                    >
                      {groupLabel(r.group)}
                    </td>
                  </tr>
                )}
                <tr
                  className="border-b border-[var(--color-border)]/50 last:border-0"
                  title={`${r.box}${r.place ? ` · ${r.place}` : ""}`}
                >
                  <td className="py-1.5 pr-2">
                    {r.what.replace(" (from stated %)", " *")}
                  </td>
                  <td className="pr-3 text-right text-[var(--color-muted-foreground)] tabular-nums">
                    {r.paper}
                  </td>
                  <td className="pr-3 text-right tabular-nums">{r.ours}</td>
                  <td className="text-center">
                    <Match r={r} />
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-muted-foreground)]">
        <span>
          ✓ within 10% · ≈ within 25% · ✗ further
          {all && " · * worked out from a percentage in the paper"}
        </span>
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          className="font-medium text-[var(--color-primary)] hover:underline"
        >
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      </div>
      <p className="mt-3 text-xs text-[var(--color-muted-foreground)]">
        Share of boxes that changed significantly: (E)F1+{" "}
        {fmt(fs.f1_II_vs_I.N_pct, 1)}% (paper 27.5%), (E)F2+{" "}
        {fmt(fs.f2_II_vs_I.N_pct, 1)}% (paper 37.5%).
      </p>
      <details className="mt-3 rounded-lg bg-[var(--color-surface-2)] px-3 py-2 text-xs leading-relaxed">
        <summary className="cursor-pointer font-medium text-[var(--color-foreground)]">
          Why some numbers differ
        </summary>
        <ul className="mt-2 space-y-2 text-[var(--color-muted-foreground)]">
          <li>{CHECK_NOTES.counting}</li>
          {dc && dc.max_row_diff === 0 && <li>{CHECK_NOTES.data}</li>}
          <li>{CHECK_NOTES.unreproduced}</li>
        </ul>
      </details>
    </Panel>
  );
}

// ───────────────────────────────────────────────────── after 2013

export function AfterPanel({ data }: { data: AlleyData }) {
  const a = data.extension.thru2024,
    b = data.extension.thru2023;
  const ew = a.east_west;
  const cell = "pr-3 text-right tabular-nums";
  const holds = a.east_west.III.ci99[0]! > 0;
  return (
    <Panel title="Same method after 2013">
      <p className="mb-3 text-sm text-[var(--color-foreground)]">
        The eastward shift is{" "}
        <strong className="font-semibold">
          still there in 2014–2024, but it has not grown.
        </strong>
      </p>
      <table className="w-full text-sm">
        <thead className="text-xs text-[var(--color-muted-foreground)]">
          <tr className="border-b border-[var(--color-border)]">
            <th className="py-1.5 pr-2 text-left font-medium">
              Tornadoes a year
            </th>
            <th className="pr-3 text-right font-medium">1954–83</th>
            <th className="pr-3 text-right font-medium">1984–2013</th>
            <th className="pr-3 text-right font-medium">2014–24</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-[var(--color-border)]/50">
            <td className="py-2 pr-2">Central Tennessee</td>
            <td className={cell}>{fmt(ew.I.east, 1)}</td>
            <td className={cell}>{fmt(ew.II.east, 1)}</td>
            <td className={cn(cell, "font-semibold")}>{fmt(ew.III.east, 1)}</td>
          </tr>
          <tr>
            <td className="py-2 pr-2">Southern Oklahoma</td>
            <td className={cell}>{fmt(ew.I.west, 1)}</td>
            <td className={cell}>{fmt(ew.II.west, 1)}</td>
            <td className={cn(cell, "font-semibold")}>{fmt(ew.III.west, 1)}</td>
          </tr>
        </tbody>
      </table>
      <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-[var(--color-muted-foreground)]">
        <li>
          {holds
            ? "Central Tennessee is still ahead, at 99% confidence."
            : "Central Tennessee is still ahead, but not quite at 99% confidence."}
        </li>
        <li>
          2024 was a record year. Without it: {fmt(b.east_west.III.east, 1)} and{" "}
          {fmt(b.east_west.III.west, 1)} a year.
        </li>
        <li>
          Only {a.n_years} years so far, so treat this as a first look. Boxes:{" "}
          {boxShort(data, data.meta.GE)} and {boxShort(data, data.meta.GW)}.
        </li>
      </ul>
    </Panel>
  );
}

// ───────────────────────────────────────────────────── method + credits

/**
 * Everything needed to check or redo the work: the raw NOAA file (linked at
 * the source; an unchanged copy is in the submission zip), the processing notebook that makes the figures,
 * the two PDF reports, and the small CSV of whatever the map is showing.
 */
export function DataFilesPanel({
  data,
  busy,
  resultsReady,
  onResults,
  onMethod,
  onMapCsv,
}: {
  data: AlleyData;
  busy: "results" | "method" | null;
  resultsReady: boolean;
  onResults: () => void;
  onMethod: () => void;
  onMapCsv: () => void;
}) {
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] px-3.5 py-2 text-sm font-medium text-[var(--color-foreground)] hover:bg-[var(--color-surface-2)] disabled:opacity-50";
  const btnPrimary =
    "inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-sm font-medium text-[var(--color-primary-foreground)] hover:opacity-90";
  const link =
    "text-[var(--color-foreground)] underline decoration-[var(--color-border)] underline-offset-2 hover:decoration-current";
  const row =
    "flex flex-col gap-3 border-t border-[var(--color-border)] py-4 first:border-t-0 first:pt-0 sm:flex-row sm:items-start sm:justify-between";
  return (
    <Panel id="data-files" title="Data & files">
      <div className="text-sm">
        <div className={row}>
          <div className="max-w-xl">
            <h3 className="font-medium text-[var(--color-foreground)]">
              Final report (EAPS 22500 mini-project)
            </h3>
            <p className="mt-1 text-[var(--color-muted-foreground)]">
              The two-page report with references and AI statement, and
              everything needed to reproduce its figures in one zip: the NOAA
              data file, the processing notebook, state outlines and a README (
              {SUBMISSION.bundleSize}).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={SUBMISSION.report}
              target="_blank"
              rel="noopener noreferrer"
              className={btnPrimary}
            >
              <FileText className="size-4" /> Report (PDF)
            </a>
            <a href={SUBMISSION.bundle} download className={btn}>
              <FolderArchive className="size-4" /> Data + code (.zip)
            </a>
          </div>
        </div>

        <div className={row}>
          <div className="max-w-xl">
            <h3 className="font-medium text-[var(--color-foreground)]">
              1. Raw data (NOAA)
            </h3>
            <p className="mt-1 text-[var(--color-muted-foreground)]">
              Every U.S. tornado since 1950 from the NOAA Storm Prediction
              Center:{" "}
              <span className="font-mono text-xs">{DATA_SOURCE.file}</span> (
              {DATA_SOURCE.size}). Public domain. Downloaded from{" "}
              <a
                href={DATA_SOURCE.page}
                target="_blank"
                rel="noopener noreferrer"
                className={link}
              >
                spc.noaa.gov/wcm
              </a>
              ; column guide{" "}
              <a
                href={DATA_SOURCE.guide}
                target="_blank"
                rel="noopener noreferrer"
                className={link}
              >
                here
              </a>
              . This page uses {data.meta.tornadoesUsed.f1.toLocaleString()}{" "}
              (E)F1+ tornadoes from it, 1954–2024.
            </p>
          </div>
          <a href={DATA_SOURCE.url} className={btn} rel="noopener noreferrer">
            <Download className="size-4" /> Download CSV
          </a>
        </div>

        <div className={row}>
          <div className="max-w-xl">
            <h3 className="font-medium text-[var(--color-foreground)]">
              2. Processing notebook (Python)
            </h3>
            <p className="mt-1 text-[var(--color-muted-foreground)]">
              Reads the NOAA file, counts tornadoes in 2.5° boxes, runs the
              statistics and draws the figures. In Google Colab: open it, then
              Runtime → Run all. It fetches the data itself.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={NOTEBOOK.colab}
              target="_blank"
              rel="noopener noreferrer"
              className={btn}
            >
              <ExternalLink className="size-4" /> Open in Colab
            </a>
            <a href={NOTEBOOK.path} download className={btn}>
              <Download className="size-4" /> .ipynb
            </a>
          </div>
        </div>

        <div className={row}>
          <div className="max-w-xl">
            <h3 className="font-medium text-[var(--color-foreground)]">
              3. Reports
            </h3>
            <p className="mt-1 text-[var(--color-muted-foreground)]">
              Results report: what the map shows for your current choices.
              Method report: every step, where I differ from the paper, and how
              to reproduce it. Map numbers: the values on the map as a small
              CSV.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onResults}
              disabled={!resultsReady || busy !== null}
              className={btn}
            >
              {busy === "results" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileDown className="size-4" />
              )}
              {resultsReady ? "Results (PDF)" : "Preparing…"}
            </button>
            <button
              type="button"
              onClick={onMethod}
              disabled={busy !== null}
              className={btn}
            >
              {busy === "method" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <BookOpen className="size-4" />
              )}
              Method (PDF)
            </button>
            <button type="button" onClick={onMapCsv} className={btn}>
              <Table2 className="size-4" /> Map numbers
            </button>
          </div>
        </div>
      </div>

      <details className="mt-2 border-t border-[var(--color-border)] pt-3">
        <summary className="cursor-pointer text-sm font-medium text-[var(--color-foreground)]">
          Credits, licences and references
        </summary>
        <dl className="mt-3 space-y-2 text-xs">
          {CREDITS.map((c) => (
            <div key={c.what}>
              <dt className="font-medium text-[var(--color-foreground)]">
                {c.what}
              </dt>
              <dd className="text-[var(--color-muted-foreground)]">
                {c.terms}
              </dd>
            </div>
          ))}
        </dl>
        <ol className="mt-4 list-decimal space-y-1 pl-5 text-xs text-[var(--color-muted-foreground)]">
          {REFERENCES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </details>
    </Panel>
  );
}

// ───────────────────────────────────────────────────── east vs west (details)

export function EastWestPanel({
  data,
  ge,
  gw,
  rows,
  sel,
  unit,
}: {
  data: AlleyData;
  ge: BoxIdx;
  gw: BoxIdx;
  rows: EastWestRow[];
  sel: Selection;
  unit: string;
}) {
  return (
    <Panel title="East box vs west box">
      <p className="mb-2 text-xs text-[var(--color-muted-foreground)]">
        {unit} per year · east {boxShort(data, ge)} · west {boxShort(data, gw)}
      </p>
      <table className="w-full text-xs tabular-nums">
        <thead className="text-left font-sans text-[var(--color-muted-foreground)]">
          <tr className="border-b border-[var(--color-border)]">
            <th className="py-1.5 pr-3 font-medium">Period</th>
            <th className="pr-3 font-medium">East</th>
            <th className="pr-3 font-medium">West</th>
            <th className="pr-3 font-medium">East − West (99% CI)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.period}
              className="border-b border-[var(--color-border)]/60 last:border-0"
            >
              <td className="py-1.5 pr-3">
                {rangeLabel(r.period === "A" ? sel.a : sel.b, sel.exclude2024)}
              </td>
              <td className="pr-3">{fmt(r.east.mean, 1)}</td>
              <td className="pr-3">{fmt(r.west.mean, 1)}</td>
              <td className="pr-3">
                {signed(r.diff.diff, 1)} {fmtCI(r.diff.ci99, 1)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

// ───────────────────────────────────────────────────── seasons (details)

export function SeasonalPanel({
  data,
  rows,
  sigByTag,
  active,
  onPick,
}: {
  data: AlleyData;
  rows: SeasonRow[];
  sigByTag: Record<string, FieldSigResult> | null;
  active: string;
  onPick: (s: SeasonRow["season"]) => void;
}) {
  return (
    <Panel title="By season">
      <table className="w-full text-xs">
        <thead className="text-left text-[var(--color-muted-foreground)]">
          <tr className="border-b border-[var(--color-border)]">
            <th className="py-1.5 pr-3 font-medium">Season</th>
            <th className="pr-3 font-medium">Biggest rise</th>
            <th className="pr-3 font-medium">Biggest drop</th>
            <th className="font-medium">Real shift?</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((r) => {
            const fs = sigByTag?.[r.season];
            return (
              <tr
                key={r.season}
                onClick={() => onPick(r.season)}
                className={cn(
                  "cursor-pointer border-b border-[var(--color-border)]/60 last:border-0 hover:bg-[var(--color-surface-2)]",
                  active === r.season && "bg-[var(--color-surface-2)]",
                )}
              >
                <td className="py-1.5 pr-3 font-sans">
                  {seasonLabel(r.season)}
                </td>
                <td className="pr-3" title={boxShort(data, r.inc)}>
                  {signed(r.incVal, 1)}
                </td>
                <td className="pr-3" title={boxShort(data, r.dec)}>
                  {signed(r.decVal, 1)}
                </td>
                <td className="font-sans">
                  {fs ? (fs.fieldSignificant ? "yes" : "no") : "…"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-[var(--color-muted-foreground)]">
        Per box, per year. Click a season to map it.
      </p>
    </Panel>
  );
}

// ───────────────────────────────────────────────────── accessible table view

export function GridTable({
  data,
  values,
  unit,
}: {
  data: AlleyData;
  values: Float64Array;
  unit: string;
}) {
  const { lat0, lon0, d } = data.meta.grid;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[11px] tabular-nums">
        <caption className="mb-2 text-left font-sans text-xs text-[var(--color-muted-foreground)]">
          {unit} per year, by 2.5° box
        </caption>
        <thead>
          <tr>
            <th />
            {Array.from({ length: NX }, (_, ix) => (
              <th
                key={ix}
                className="px-1 text-right font-medium text-[var(--color-muted-foreground)]"
              >
                {-(lon0 + d * ix)}°W
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: NY }, (_, k) => NY - 1 - k).map((iy) => (
            <tr key={iy} className="border-t border-[var(--color-border)]/60">
              <th className="pr-2 text-left font-medium text-[var(--color-muted-foreground)]">
                {lat0 + d * iy}°N
              </th>
              {Array.from({ length: NX }, (_, ix) => (
                <td key={ix} className="px-1 text-right">
                  {fmt(values[iy * NX + ix]!, 2)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
