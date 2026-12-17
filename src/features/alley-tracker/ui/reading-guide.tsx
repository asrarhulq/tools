"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { diverging, sequential, SERIES } from "../lib/colors";
import { PAPER_CREDIT } from "../config";

/**
 * "How to read this page": a side sheet built on the native <dialog> element
 * (focus trap, Esc to close and the backdrop come from the browser). Opened
 * from the header, or at one section from the small "?" buttons beside the
 * map, the chart and the paper check. Every mark it explains is drawn with the
 * same colours the page uses, so the key always matches what is on screen.
 */

export type GuideSection = "start" | "map" | "chart" | "check" | "terms";

const NAV: { id: GuideSection; label: string }[] = [
  { id: "start", label: "Start here" },
  { id: "map", label: "The map" },
  { id: "chart", label: "The bar chart" },
  { id: "check", label: "The paper check" },
  { id: "terms", label: "Words used" },
];

export function ReadingGuide({
  open,
  section,
  dark,
  onClose,
}: {
  open: boolean;
  section: GuideSection;
  dark: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
    if (open)
      requestAnimationFrame(() =>
        dlg
          .querySelector(`#guide-${section}`)
          ?.scrollIntoView({ block: "start" }),
      );
  }, [open, section]);

  const go = (id: GuideSection) =>
    ref.current
      ?.querySelector(`#guide-${id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });

  const col = dark ? SERIES.dark : SERIES.light;
  const ink = dark ? "#f0efec" : "#111111";

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="guide-title"
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-lg overflow-hidden border-l border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-foreground)] shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-6 pt-5 pb-3">
          <div>
            <h2
              id="guide-title"
              className="text-lg font-semibold tracking-tight"
            >
              How to read this page
            </h2>
            <nav
              className="mt-2 flex flex-wrap gap-1.5"
              aria-label="Guide sections"
            >
              {NAV.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => go(n.id)}
                  className="rounded-full border border-[var(--color-border)] px-2.5 py-0.5 text-xs text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)]"
                >
                  {n.label}
                </button>
              ))}
            </nav>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the guide"
            className="rounded-md p-1.5 text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)]"
          >
            <X className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6 text-sm leading-relaxed">
          {/* ── start ─────────────────────────────────── */}
          <Section id="start" title="Start here">
            <p>
              The page asks one question:{" "}
              <strong>did Tornado Alley move east?</strong> Read it top to
              bottom.
            </p>
            <ol className="mt-3 space-y-2">
              <Step n={1}>
                <strong>The answer.</strong> The three small maps and the three
                cards under them show where tornadoes were most common in each
                period and how far that centre moved.
              </Step>
              <Step n={2}>
                <strong>Explore the data.</strong> Drag the Period A and B
                sliders (ticks mark the paper’s periods) and pick what to count
                and a season. The three numbers on top, the map and the chart
                all update at once. Click any box to see its year-by-year
                record.
              </Step>
              <Step n={3}>
                <strong>{"Data & files."}</strong> The raw NOAA file, the Python
                notebook that redoes the analysis, and the PDF reports.
              </Step>
            </ol>
            <p className="mt-3 text-[var(--color-muted-foreground)]">
              The check against {PAPER_CREDIT.short}, the years after 2013 and
              the area near Purdue are in “More detail” at the bottom.
            </p>
          </Section>

          {/* ── map ─────────────────────────────────── */}
          <Section id="map" title="The map">
            <p>
              The study area (30–50°N, 80–105°W) is cut into 80 squares, each
              2.5° on a side, roughly 250 km across. Each square shows a{" "}
              <strong>yearly average</strong>.
            </p>
            <Key>
              <KeyRow
                mark={
                  <Gradient
                    stops={[-1, -0.5, 0, 0.5, 1].map((t) =>
                      diverging(t, 1, dark),
                    )}
                  />
                }
              >
                <strong>Change view.</strong> Red: more tornadoes a year in
                period B than in A. Blue: fewer. Pale: little change. The
                numbers at the ends of the colour bar are tornadoes per year.
              </KeyRow>
              <KeyRow
                mark={
                  <Gradient
                    stops={[0, 0.25, 0.5, 0.75, 1].map((t) =>
                      sequential(t, 1, dark),
                    )}
                  />
                }
              >
                <strong>Period A / Period B views.</strong> Colour shows
                tornadoes a year in that period; the right-hand end of the
                colour bar means the most.
              </KeyRow>
              <KeyRow
                mark={
                  <svg width="28" height="28" aria-hidden>
                    <rect
                      width="28"
                      height="28"
                      rx="4"
                      fill={diverging(0.6, 1, dark)}
                    />
                    <circle
                      cx="14"
                      cy="14"
                      r="3.5"
                      fill={ink}
                      stroke={dark ? "#1b1b19" : "#fff"}
                    />
                  </svg>
                }
              >
                <strong>Dot:</strong> the change in this square is bigger than
                chance would give (95% confidence).
              </KeyRow>
              <KeyRow
                mark={
                  <svg width="28" height="28" aria-hidden>
                    <rect
                      x="2"
                      y="2"
                      width="24"
                      height="24"
                      rx="3"
                      fill="none"
                      stroke={ink}
                      strokeWidth="2.5"
                    />
                  </svg>
                }
              >
                <strong>Solid black frame:</strong> the biggest rise.{" "}
                <strong>Dashed frame:</strong> the biggest drop.{" "}
                <strong>Coloured frame:</strong> the square you selected.
              </KeyRow>
              <KeyRow
                mark={
                  <svg width="28" height="28" aria-hidden>
                    <circle
                      cx="14"
                      cy="14"
                      r="11"
                      fill="none"
                      stroke="var(--color-primary)"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                    <text
                      x="14"
                      y="18.5"
                      textAnchor="middle"
                      fontSize="13"
                      fill="#b59a62"
                    >
                      ★
                    </text>
                  </svg>
                }
              >
                <strong>Star and dashed circle:</strong> West Lafayette and the
                distance used in “Near Purdue”.
              </KeyRow>
            </Key>
            <Callout>
              <strong>“Real shift” or “Could be chance”.</strong> Even with no
              real change, a few squares get a dot by luck. The badge compares
              the share of squares with a dot against how many luck alone would
              give. More than that means the change across the whole map is real
              (the paper calls this field significance).
            </Callout>
            <p className="text-[var(--color-muted-foreground)]">
              Hover a square for its numbers. The table button next to the map
              shows the same values as a grid of numbers.
            </p>
          </Section>

          {/* ── chart ─────────────────────────────────── */}
          <Section id="chart" title="The bar chart">
            <p>
              Shown for the selected square and for “Near Purdue”. One bar per
              year.
            </p>
            <Key>
              <KeyRow mark={<Bars colors={[col.a, col.a, col.a]} />}>
                <strong>Blue bars:</strong> years in period A.
              </KeyRow>
              <KeyRow mark={<Bars colors={[col.b, col.b, col.b]} />}>
                <strong>Orange bars:</strong> years in period B.
              </KeyRow>
              <KeyRow
                mark={<Bars colors={["#cfcdc6", "#cfcdc6", "#cfcdc6"]} />}
              >
                <strong>Grey bars:</strong> years in neither period.
              </KeyRow>
              <KeyRow
                mark={
                  <svg width="28" height="28" aria-hidden>
                    <rect
                      x="1"
                      y="9"
                      width="26"
                      height="10"
                      fill={col.b}
                      opacity="0.18"
                    />
                    <line
                      x1="1"
                      x2="27"
                      y1="14"
                      y2="14"
                      stroke={col.b}
                      strokeWidth="2"
                    />
                  </svg>
                }
              >
                <strong>Line and shaded band:</strong> the period’s average, and
                the range it would likely fall in if the years had gone a little
                differently (95%).
              </KeyRow>
              <KeyRow
                mark={
                  <span className="rounded bg-[var(--color-ok)]/12 px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-ok)]">
                    up 6.8
                  </span>
                }
              >
                <strong>Badge:</strong> how much the average changed from A to
                B, and whether that is bigger than chance.
              </KeyRow>
            </Key>
            <p className="text-[var(--color-muted-foreground)]">
              A dashed, empty bar is 2024 when “Leave out 2024” is on (it was a
              record year).
            </p>
          </Section>

          {/* ── check ─────────────────────────────────── */}
          <Section id="check" title="The paper check">
            <p>
              Each row is a number printed in {PAPER_CREDIT.short}, next to the
              same number from my own code and data.
            </p>
            <Key>
              <KeyRow mark={<Mark c="var(--color-ok)">✓</Mark>}>
                Within 10% of the paper.
              </KeyRow>
              <KeyRow mark={<Mark c="var(--color-warn)">≈</Mark>}>
                Within 25%.
              </KeyRow>
              <KeyRow mark={<Mark c="#c2410c">✗</Mark>}>
                Further apart. “Why some numbers differ” explains each one.
              </KeyRow>
            </Key>
            <p className="text-[var(--color-muted-foreground)]">
              A * marks a number I worked out from a percentage in the paper.
              Hover a row to see which square it is.
            </p>
          </Section>

          {/* ── terms ─────────────────────────────────── */}
          <Section id="terms" title="Words used">
            <dl className="space-y-3">
              <Term t="(E)F1+">
                Tornadoes rated 1 or higher on the Fujita scale (the Enhanced
                Fujita scale since 2007), meaning at least moderate damage. The
                weakest, (E)F0, are left out because how many get reported grew
                with population.
              </Term>
              <Term t="(E)F2+">
                Rated 2 or higher: “significant” tornadoes, with considerable
                damage.
              </Term>
              <Term t="Tornado day">
                A day with at least one tornado in a square. A big outbreak
                counts once, so a few huge days cannot dominate.
              </Term>
              <Term t="Period A / B">
                The two stretches of years being compared. The paper used
                1954–1983 (Period I) and 1984–2013 (Period II); 2014–2024 is my
                extension.
              </Term>
              <Term t="Significant">
                A change this big would happen by chance less than 5% of the
                time.
              </Term>
              <Term t="Seasons">
                Winter = Dec–Feb, spring = Mar–May, summer = Jun–Aug, autumn =
                Sep–Nov.
              </Term>
              <Term t="Counting rule">
                A tornado counts in every square its path touches. Like the
                paper, a tornado that crosses a state line is also counted once
                per state piece.
              </Term>
            </dl>
            <p className="mt-4 text-[var(--color-muted-foreground)]">
              Every step is set out in full in the method report{" "}
              {"(under Data & files)."}
            </p>
          </Section>
        </div>
      </div>
    </dialog>
  );
}

// ───────────────────────────────────────────────────── small pieces

function Section({
  id,
  title,
  children,
}: {
  id: GuideSection;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={`guide-${id}`} className="scroll-mt-4 space-y-3">
      <h3 className="text-base font-semibold tracking-tight">{title}</h3>
      {children}
    </section>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-xs font-semibold text-[var(--color-primary-foreground)]">
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return (
    <ul className="divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)]">
      {children}
    </ul>
  );
}

function KeyRow({
  mark,
  children,
}: {
  mark: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 px-3 py-2.5">
      <span className="flex w-16 shrink-0 justify-center">{mark}</span>
      <span>{children}</span>
    </li>
  );
}

function Gradient({ stops }: { stops: string[] }) {
  return (
    <span
      aria-hidden
      className="h-3 w-16 rounded-full"
      style={{ background: `linear-gradient(90deg, ${stops.join(",")})` }}
    />
  );
}

function Bars({ colors }: { colors: string[] }) {
  return (
    <svg width="28" height="28" aria-hidden>
      {colors.map((c, i) => (
        <rect
          key={i}
          x={2 + i * 9}
          y={[10, 4, 14][i]}
          width="7"
          height={[18, 24, 14][i]}
          fill={c}
        />
      ))}
    </svg>
  );
}

function Mark({ c, children }: { c: string; children: React.ReactNode }) {
  return (
    <span className="text-lg font-semibold" style={{ color: c }}>
      {children}
    </span>
  );
}

function Callout({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border-l-2 border-[var(--color-primary)] bg-[var(--color-surface-2)] px-3.5 py-2.5">
      {children}
    </div>
  );
}

function Term({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-semibold">{t}</dt>
      <dd className="text-[var(--color-muted-foreground)]">{children}</dd>
    </div>
  );
}
