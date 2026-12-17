"use client";

import type { Selection } from "../lib/types";
import type { FieldSigResult } from "../lib/stats";
import type { SeriesStats } from "../state/analysis";
import { rangeLabel } from "../lib/data";
import { SERIES } from "../lib/colors";
import { Swatch, fmt } from "./primitives";
import { cn } from "@/lib/utils";

/**
 * Explorer layout modelled on interactive science simulators such as
 * En-ROADS (Climate Interactive / MIT Sloan) and NOAA's Climate Explorer:
 * a strip of live outcome numbers on top, grouped controls with sliders on
 * the side, and the map and chart redrawing as the controls move.
 */

// ───────────────────────────────────────────────────── outcome strip

function Tile({
  label,
  children,
  foot,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  foot?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-[var(--color-surface-2)] px-4 py-3">
      <span className="truncate text-xs text-[var(--color-muted-foreground)]">
        {label}
      </span>
      <div className="flex flex-wrap items-baseline gap-x-2 text-[var(--color-foreground)]">
        {children}
      </div>
      {foot ? (
        <span className="text-xs text-[var(--color-muted-foreground)]">
          {foot}
        </span>
      ) : null}
    </div>
  );
}

function Badge({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "rounded px-1.5 py-0.5 text-xs font-medium",
        ok
          ? "bg-[var(--color-ok)]/15 text-[var(--color-ok)]"
          : "bg-[var(--color-warn)]/15 text-[var(--color-warn)]",
      )}
    >
      {children}
    </span>
  );
}

function AtoB({ s, dark }: { s: SeriesStats; dark: boolean }) {
  const col = dark ? SERIES.dark : SERIES.light;
  return (
    <>
      <span className="inline-flex items-baseline gap-1.5">
        <Swatch color={col.a} className="self-center" />
        <span className="text-2xl font-semibold tabular-nums">
          {fmt(s.a.mean, 1)}
        </span>
      </span>
      <span aria-hidden className="text-[var(--color-muted-foreground)]">
        →
      </span>
      <span className="inline-flex items-baseline gap-1.5">
        <Swatch color={col.b} className="self-center" />
        <span className="text-2xl font-semibold tabular-nums">
          {fmt(s.b.mean, 1)}
        </span>
      </span>
      <span className="text-xs text-[var(--color-muted-foreground)]">
        a year
      </span>
    </>
  );
}

function changeBadge(s: SeriesStats) {
  const sig = s.diff.ci95[0] > 0 || s.diff.ci95[1] < 0;
  return (
    <Badge ok={sig}>
      {s.diff.diff >= 0 ? "up" : "down"} {fmt(Math.abs(s.diff.diff), 1)} ·{" "}
      {sig ? "significant" : "could be chance"}
    </Badge>
  );
}

export function OutcomeStrip({
  sig,
  running,
  box,
  boxName,
  ring,
  sel,
  dark,
}: {
  sig: FieldSigResult | null;
  running: boolean;
  box: SeriesStats;
  boxName: string;
  ring: SeriesStats;
  sel: Selection;
  dark: boolean;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-3" aria-live="polite">
      <Tile
        label="Whole map: boxes that changed significantly"
        foot={
          sig && !running
            ? `Chance alone gives up to ${fmt(sig.threshold, 0)}%.`
            : "Testing…"
        }
      >
        <span className="text-2xl font-semibold tabular-nums">
          {sig && !running ? `${fmt(sig.N, 0)}%` : "…"}
        </span>
        {sig && !running ? (
          <Badge ok={sig.fieldSignificant}>
            {sig.fieldSignificant ? "real shift" : "could be chance"}
          </Badge>
        ) : null}
      </Tile>
      <Tile label={`Selected box: ${boxName}`} foot={changeBadge(box)}>
        <AtoB s={box} dark={dark} />
      </Tile>
      <Tile
        label={`Within ${sel.radiusKm} km of West Lafayette`}
        foot={changeBadge(ring)}
      >
        <AtoB s={ring} dark={dark} />
      </Tile>
    </div>
  );
}

// ───────────────────────────────────────────────────── control group

/** One En-ROADS style control: name and current value on one line, control below. */
export function Control({
  title,
  value,
  hint,
  children,
}: {
  title: string;
  value?: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-[var(--color-border)] py-3.5 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-[var(--color-foreground)]">
          {title}
        </span>
        {value ? (
          <span className="text-sm font-semibold text-[var(--color-foreground)] tabular-nums">
            {value}
          </span>
        ) : null}
      </div>
      {children}
      {hint ? (
        <span className="text-xs text-[var(--color-muted-foreground)]">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export function periodValue(sel: Selection, which: "a" | "b") {
  return rangeLabel(sel[which], sel.exclude2024);
}
