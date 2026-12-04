import type { jsPDF as JsPDF } from "jspdf";
import { PAPER_CREDIT, PROJECT, REFERENCES } from "../config";

/**
 * Shared page furniture for the two PDFs (results report, method report):
 * plain academic style — Times, black text, numbered sections, booktabs-like
 * tables. One cursor (`k.y`) flows down the page and breaks to a new page when
 * a block would not fit. jsPDF + autotable are imported lazily by the caller,
 * so neither is in the page bundle until a button is pressed.
 */

export const INK: [number, number, number] = [20, 20, 20];
export const MUTED: [number, number, number] = [95, 95, 95];
export const M = 20; // margin, mm

/** The built-in Times font is WinAnsi-only: map the few non-WinAnsi glyphs we use. */
export function pdfSafe(t: string): string {
  return t
    .replace(/−/g, "-")
    .replace(/→/g, "->")
    .replace(/α/g, "alpha")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=");
}

type Style = "normal" | "bold" | "italic" | "bolditalic";

export async function makePdf() {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  // Route every string through pdfSafe (text + wrapping measure the same glyphs).
  const rawText = doc.text.bind(doc);
  const rawSplit = doc.splitTextToSize.bind(doc);
  const safe = (t: unknown) =>
    typeof t === "string"
      ? pdfSafe(t)
      : Array.isArray(t)
        ? t.map((x) => (typeof x === "string" ? pdfSafe(x) : x))
        : t;
  doc.text = ((t: unknown, ...rest: unknown[]) =>
    (rawText as (...a: unknown[]) => JsPDF)(
      safe(t),
      ...rest,
    )) as typeof doc.text;
  doc.splitTextToSize = ((t: unknown, ...rest: unknown[]) =>
    (rawSplit as (...a: unknown[]) => string[])(
      safe(t),
      ...rest,
    )) as typeof doc.splitTextToSize;

  const W = doc.internal.pageSize.getWidth(),
    H = doc.internal.pageSize.getHeight();
  const TW = W - 2 * M;

  const k = {
    doc,
    W,
    H,
    TW,
    y: M,
    font(size: number, style: Style = "normal", color = INK) {
      doc.setFont("times", style);
      doc.setFontSize(size);
      doc.setTextColor(...color);
    },
    need(h: number) {
      if (k.y + h > H - M - 8) k.newPage();
    },
    newPage() {
      doc.addPage();
      k.y = M;
    },
    para(text: string, size = 10.5, style: Style = "normal", gap = 2.5) {
      k.font(size, style);
      const lines = doc.splitTextToSize(text, TW) as string[];
      const lh = size * 0.42;
      k.need(lines.length * lh);
      doc.text(lines, M, k.y + lh * 0.8, { align: "justify", maxWidth: TW });
      k.y += lines.length * lh + gap;
    },
    /** Paragraph that starts with a bold lead-in ("Data. The file …"). */
    lead(head: string, text: string, size = 10.5, gap = 2.5) {
      k.need(size * 0.42 * 3);
      k.font(size, "bold");
      doc.text(head, M, k.y + size * 0.42 * 0.8);
      k.y += size * 0.42 + 0.8;
      k.para(text, size, "normal", gap);
    },
    bullet(text: string, size = 10, gap = 1.2) {
      k.font(size);
      const lines = doc.splitTextToSize(text, TW - 5) as string[];
      const lh = size * 0.42;
      k.need(lines.length * lh);
      doc.text("•", M + 1, k.y + lh * 0.8);
      doc.text(lines, M + 5, k.y + lh * 0.8, { maxWidth: TW - 5 });
      k.y += lines.length * lh + gap;
    },
    heading(t: string, level: 1 | 2 = 1) {
      k.need(28); // keep a heading with at least its first lines
      k.y += level === 1 ? 3 : 1.5;
      k.font(level === 1 ? 12.5 : 11, "bold");
      doc.text(t, M, k.y + 4);
      k.y += level === 1 ? 7.5 : 6.5;
    },
    caption(t: string) {
      k.font(9, "normal", MUTED);
      const lines = doc.splitTextToSize(t, TW) as string[];
      doc.text(lines, M, k.y + 3.2);
      k.y += lines.length * 3.9 + 4;
    },
    table(
      head: string[],
      body: (string | number)[][],
      opts: { colW?: number[]; fontSize?: number } = {},
    ) {
      k.need(10 + Math.min(body.length, 6) * 5);
      autoTable(doc, {
        startY: k.y,
        head: [head.map(pdfSafe)],
        body: body.map((r) => r.map((c) => pdfSafe(String(c)))),
        theme: "plain",
        margin: { left: M, right: M, top: M, bottom: M + 8 },
        styles: {
          font: "times",
          fontSize: opts.fontSize ?? 9,
          cellPadding: { top: 1, bottom: 1, left: 1.2, right: 1.2 },
          textColor: INK,
          lineColor: INK,
        },
        headStyles: {
          fontStyle: "bold",
          lineWidth: { top: 0.35, bottom: 0.2 },
        },
        bodyStyles: { lineWidth: 0 },
        columnStyles: opts.colW
          ? Object.fromEntries(opts.colW.map((w, i) => [i, { cellWidth: w }]))
          : undefined,
      });
      const last = (doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable.finalY;
      doc.setDrawColor(...INK);
      doc.setLineWidth(0.35);
      doc.line(M, last, W - M, last);
      k.y = last + 5;
    },
    /** Centered title block: title, subtitle, author, course, date. */
    titleBlock(title: string, subtitle: string) {
      k.font(17, "bold");
      doc.text(title, W / 2, k.y + 4, { align: "center" });
      k.y += 10.5;
      k.font(11, "italic");
      doc.text(subtitle, W / 2, k.y, { align: "center" });
      k.y += 7;
      k.font(12, "bold");
      doc.text(PROJECT.author, W / 2, k.y, { align: "center" });
      k.y += 5.5;
      k.font(10.5);
      for (const l of [
        `${PROJECT.courseLine} · Instructor: ${PROJECT.instructor}`,
        `${PROJECT.department}, ${PROJECT.university}`,
        new Date().toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      ]) {
        doc.text(l, W / 2, k.y, { align: "center" });
        k.y += 4.8;
      }
      k.y += 4;
    },
    /** Shaded "Based on" box crediting the paper. */
    creditBox() {
      k.font(9.5);
      const credit = doc.splitTextToSize(
        `Based on: ${PAPER_CREDIT.authors} (2016), "${PAPER_CREDIT.title}," ${PAPER_CREDIT.journal}, doi:${PAPER_CREDIT.doi}. ${PAPER_CREDIT.note}`,
        TW - 8,
      ) as string[];
      const ch = credit.length * 4 + 4;
      doc.setFillColor(245, 243, 238);
      doc.setDrawColor(150, 150, 150);
      doc.setLineWidth(0.8);
      doc.rect(M, k.y, TW, ch, "F");
      doc.line(M, k.y, M, k.y + ch);
      doc.text(credit, M + 4, k.y + 5);
      k.y += ch + 7;
    },
    references() {
      k.heading("References");
      k.font(9);
      REFERENCES.forEach((r, i) => {
        const lines = doc.splitTextToSize(r, TW - 7) as string[];
        k.need(lines.length * 4 + 1.5);
        doc.text(`${i + 1}.`, M, k.y + 3);
        doc.text(lines, M + 7, k.y + 3, { maxWidth: TW - 7 });
        k.y += lines.length * 4 + 1.5;
      });
    },
    /** Footer on every page, then save. */
    finish(label: string, filename: string) {
      const n = doc.getNumberOfPages();
      for (let i = 1; i <= n; i++) {
        doc.setPage(i);
        k.font(8.5, "normal", MUTED);
        doc.text(
          `${PROJECT.author} · ${PROJECT.courseLine}, ${PROJECT.university} · ${label} · method: ${PAPER_CREDIT.short}`,
          M,
          H - 10,
        );
        doc.text(`Page ${i} of ${n}`, W - M, H - 10, { align: "right" });
      }
      doc.save(filename);
    },
  };
  return k;
}

export type PdfKit = Awaited<ReturnType<typeof makePdf>>;
