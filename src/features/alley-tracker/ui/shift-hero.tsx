"use client";

import { useMemo } from "react";
import type { AlleyData } from "../lib/types";
import { NX, NY, boxSeries, meanGrid, yearIdx } from "../lib/data";
import { outlinePath, project } from "../lib/geo";
import { sequential } from "../lib/colors";
import { fmt } from "./primitives";

/**
 * Opening figure: (E)F1+ tornadoes per year in each 2.5° box for the three
 * periods, on one shared colour scale, with each period's centre of activity
 * (the count-weighted mean position of the box centres) and the track it took.
 * A plain summary of the shift before any controls; not one of the paper's
 * statistics, so it is labelled as our addition.
 */

const PERIODS = [
  { label: "1954–1983", note: "Period I", r: [1954, 1983] as [number, number] },
  {
    label: "1984–2013",
    note: "Period II",
    r: [1984, 2013] as [number, number],
  },
  {
    label: "2014–2024",
    note: "After the paper",
    r: [2014, 2024] as [number, number],
  },
];

/** East and south components (km) of the move from a to b, at their mean latitude. */
function moveKm(a: [number, number], b: [number, number]) {
  const kmPerDeg = 111.2;
  const midLat = ((a[0] + b[0]) / 2) * (Math.PI / 180);
  return {
    east: (b[1] - a[1]) * kmPerDeg * Math.cos(midLat),
    south: (a[0] - b[0]) * kmPerDeg,
  };
}

export function useShift(data: AlleyData) {
  return useMemo(() => {
    const s = boxSeries(data, "f1c", "ALL");
    const { lat0, lon0, d } = data.meta.grid;
    const grids = PERIODS.map((p) => meanGrid(s, yearIdx(data, p.r, false)));
    const centres = grids.map((g) => {
      let w = 0,
        la = 0,
        lo = 0;
      for (let iy = 0; iy < NY; iy++)
        for (let ix = 0; ix < NX; ix++) {
          const v = g[iy * NX + ix]!;
          w += v;
          la += v * (lat0 + d * (iy + 0.5));
          lo += v * (lon0 + d * (ix + 0.5));
        }
      return [la / w, lo / w] as [number, number];
    });
    const max = Math.max(...grids.flatMap((g) => Array.from(g)));
    const moves = centres.map((c) => moveKm(centres[0]!, c));
    return { grids, centres, max, moves };
  }, [data]);
}

export function ShiftHero({
  data,
  dark,
  onHelp,
}: {
  data: AlleyData;
  dark: boolean;
  onHelp: () => void;
}) {
  const { grids, centres, max, moves } = useShift(data);
  const m1 = moves[1]!,
    m2 = moves[2]!;
  const outline = useMemo(() => outlinePath(data.outline), [data.outline]);
  const { lat0, lon0, d } = data.meta.grid;
  const [gx0, gy0] = project(lon0, lat0 + d * NY);
  const [gx1, gy1] = project(lon0 + d * NX, lat0);
  const pad = 14;
  const vb = `${gx0 - pad} ${gy0 - pad} ${gx1 - gx0 + 2 * pad} ${gy1 - gy0 + 2 * pad}`;
  const ink = dark ? "#f0efec" : "#111111";
  const halo = dark ? "#1b1b19" : "#ffffff";
  const pts = centres.map(([la, lo]) => project(lo, la));

  return (
    <section
      aria-label="Where tornado activity was centred in each period"
      className="rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--color-foreground)] sm:text-xl">
            The centre of U.S. tornado activity moved east
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted-foreground)]">
            About {fmt(m1.east, 0)} km east between 1954–83 and 1984–2013, and{" "}
            {fmt(m2.east, 0)} km east (and {fmt(m2.south, 0)} km south) of its
            starting point by 2014–24. Box colour shows (E)F1+ tornadoes a year
            (scale below); the ringed dot marks each period’s centre.
          </p>
        </div>
        <button
          type="button"
          onClick={onHelp}
          className="text-sm font-medium text-[var(--color-primary)] hover:underline"
        >
          How to read these maps
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {PERIODS.map((p, k) => (
          <figure key={p.label} className="min-w-0">
            <svg
              viewBox={vb}
              className="h-auto w-full"
              role="img"
              aria-label={`(E)F1+ tornadoes per year, ${p.label}; centre ${fmt(centres[k]![0], 1)}°N ${fmt(-centres[k]![1], 1)}°W`}
            >
              <clipPath id={`hero-clip-${k}`}>
                <rect
                  x={gx0}
                  y={gy0}
                  width={gx1 - gx0}
                  height={gy1 - gy0}
                  rx={6}
                />
              </clipPath>
              <g clipPath={`url(#hero-clip-${k})`}>
                {Array.from({ length: NY }, (_, iy) =>
                  Array.from({ length: NX }, (_, ix) => {
                    const [x0, y0] = project(
                      lon0 + d * ix,
                      lat0 + d * (iy + 1),
                    );
                    const [x1, y1] = project(
                      lon0 + d * (ix + 1),
                      lat0 + d * iy,
                    );
                    return (
                      <rect
                        key={`${iy}-${ix}`}
                        x={x0}
                        y={y0}
                        width={x1 - x0}
                        height={y1 - y0}
                        fill={sequential(
                          grids[k]![iy * NX + ix]! ** 2 / max,
                          max,
                          dark,
                        )}
                        stroke={halo}
                        strokeWidth={2}
                      />
                    );
                  }),
                )}
                <path
                  d={outline}
                  fill="none"
                  stroke={ink}
                  strokeOpacity={0.28}
                  strokeWidth={1.6}
                />
              </g>
              {/* track of earlier centres */}
              {k > 0 && (
                <polyline
                  points={pts
                    .slice(0, k + 1)
                    .map((q) => q.join(","))
                    .join(" ")}
                  fill="none"
                  stroke={halo}
                  strokeWidth={13}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {k > 0 && (
                <polyline
                  points={pts
                    .slice(0, k + 1)
                    .map((q) => q.join(","))
                    .join(" ")}
                  fill="none"
                  stroke={ink}
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {pts.slice(0, k).map((q, j) => (
                <circle
                  key={j}
                  cx={q[0]}
                  cy={q[1]}
                  r={11}
                  fill={halo}
                  stroke={ink}
                  strokeOpacity={0.7}
                  strokeWidth={3}
                />
              ))}
              <circle
                cx={pts[k]![0]}
                cy={pts[k]![1]}
                r={30}
                fill="none"
                stroke={halo}
                strokeWidth={14}
              />
              <circle
                cx={pts[k]![0]}
                cy={pts[k]![1]}
                r={30}
                fill="none"
                stroke={ink}
                strokeWidth={6}
              />
              <circle cx={pts[k]![0]} cy={pts[k]![1]} r={13} fill={ink} />
            </svg>
            <figcaption className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 text-xs sm:text-sm">
              <span className="font-semibold text-[var(--color-foreground)]">
                {p.label}
              </span>
              <span className="text-[var(--color-muted-foreground)]">
                {k === 0
                  ? p.note
                  : `${fmt(moves[k]!.east, 0)} km east of 1954–83`}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-[var(--color-muted-foreground)]">
        <span className="tabular-nums">0</span>
        <span
          aria-hidden
          className="h-2 w-36 rounded-full"
          style={{
            background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1]
              .map((t) => sequential(t * t * max, max, dark))
              .join(",")})`,
          }}
        />
        <span className="tabular-nums">{fmt(max, 0)}</span>
        <span>(E)F1+ tornadoes a year per box</span>
      </div>
      <p className="mt-2 text-[11px] text-[var(--color-muted-foreground)]">
        Centre = average position of the box centres, weighted by each box’s
        tornadoes per year (our addition, not a statistic from the paper). It
        only describes the 30–50°N, 80–105°W study area.
      </p>
    </section>
  );
}
