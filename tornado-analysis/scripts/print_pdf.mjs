// print_pdf.mjs -- print report.html to PDF (US Letter, 1-inch margins,
// centred 9-pt page number in the footer, as in the course template).
// Usage: node print_pdf.mjs IN.html OUT.pdf   (needs Playwright's Chromium;
// set PLAYWRIGHT to the playwright package path if it is not resolvable)
import path from "node:path";
import { pathToFileURL } from "node:url";

const [, , inp, out] = process.argv;
const pw = process.env.PLAYWRIGHT ?? "playwright";
const { chromium } = await import(pw);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(path.resolve(inp)).href, { waitUntil: "load" });
await page.pdf({
  path: out,
  format: "Letter",
  margin: { top: "1in", bottom: "1in", left: "1in", right: "1in" },
  displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate:
    '<div style="width:100%;text-align:center;font-family:Arial;font-size:9pt;margin-bottom:0.45in"><span class="pageNumber"></span></div>',
  printBackground: true,
});
await browser.close();
console.log("wrote", out);
