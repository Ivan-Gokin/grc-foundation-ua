// Downloads: CSV and Excel.
import { D, S, t } from "./core.js";

// ------------------------------------------------------------------ exports
// a cell that starts like a formula (=, +, -, @) is written as text: engine/assets/js/safe.js, SECURITY.md
export function csvCell(v) { return KrSafe.csvCell(v); }
export function download(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export function downloadCsv(name, header, rows) {
  const text = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  download(name, "﻿" + text, "text/csv;charset=utf-8"); // BOM so Excel reads Cyrillic
}
let xlsxLoading = null;
export function loadXlsx() {
  if (window.XLSX) return Promise.resolve();
  if (!xlsxLoading) xlsxLoading = new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = "assets/vendor/xlsx.mini.min.js";
    s.onload = ok; s.onerror = () => { xlsxLoading = null; s.remove(); fail(new Error("")); }; // the next click tries again
    document.head.appendChild(s);
  });
  return xlsxLoading;
}
export function downloadXlsx(name, sheet, header, rows, widths) {
  return downloadWorkbook(name, [{ name: sheet, header, rows, widths }]);
}
// Several sheets, each with filters on and its header (and first column) frozen. SheetJS CE does not write frozen
// panes, so the sheet XML is patched in the finished file. Without opts.noAbout an "about" sheet is added.
const XLSX_CELL_MAX = 32767;
export async function downloadWorkbook(name, sheets, opts = {}) {
  const fw = S.fw, sectors = S.sectors.join(", ") || "all"; // read before the await
  await loadXlsx();
  const wb = XLSX.utils.book_new();
  const all = sheets.map((sh) => ({ freeze: [1, 1], ...sh }));
  all.forEach(({ name: sheet, header, rows, widths, noFilter, links }) => {
    if (!rows.length) rows = [header.map(() => "")];
    // Excel refuses a cell longer than 32,767 characters (SheetJS throws, so the whole download failed for large
    // profiles): such a cell is cut, with a note that the CSV has the full text
    rows = rows.map((row) => row.map((v, c) => {
      if (typeof v !== "string" || v.length <= XLSX_CELL_MAX) return v;
      console.warn(`xlsx: cut ${sheet} / ${header[c]}: ${v.length} characters`);
      const note = t("xlsxCellCut");
      return v.slice(0, XLSX_CELL_MAX - note.length - 2).replace(/\s+\S*$/, "") + "… " + note;
    }));
    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    // columns whose https values become clickable links
    (links || []).forEach((c) => rows.forEach((row, y) => {
      const v = row[c], cell = ws[XLSX.utils.encode_cell({ r: y + 1, c })];
      if (cell && typeof v === "string" && v.startsWith("https://")) cell.l = { Target: v };
    }));
    ws["!cols"] = (widths || header.map(() => 24)).map((w) => ({ wch: w }));
    if (!noFilter) ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: header.length - 1 } }) };
    XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
  });
  if (!opts.noAbout) {
    const ai = D.mappings.filter((m) => m.framework_id === fw && m.review_status === "ai_draft").length;
    const meta = [["note", ai ? t("aiFileNote") : ""], ["version", D.meta ? D.meta.version : ""], ["date", new Date().toISOString().slice(0, 10)], ["framework", fw], ["sectors", sectors], ["url", location.href]];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(meta), "about");
    all.push({ freeze: [0, 0] });
  }
  let out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  try {
    const zip = XLSX.CFB.read(new Uint8Array(out), { type: "array" });
    all.forEach(({ freeze: [x, y], lists, rows }, i) => {
      if (!x && !y && !(lists && lists.length)) return;
      const e = XLSX.CFB.find(zip, `/xl/worksheets/sheet${i + 1}.xml`);
      if (!e) return;
      let xml = new TextDecoder().decode(new Uint8Array(e.content));
      if (x || y) {
        const cell = XLSX.utils.encode_cell({ r: y, c: x });
        const pane = x && y ? "bottomRight" : y ? "bottomLeft" : "topRight";
        xml = xml.replace(/<sheetView([^>]*)\/>/,
          `<sheetView$1><pane${x ? ` xSplit="${x}"` : ""}${y ? ` ySplit="${y}"` : ""} topLeftCell="${cell}" activePane="${pane}" state="frozen"/><selection pane="${pane}" activeCell="${cell}" sqref="${cell}"/></sheetView>`);
      }
      // drop-down lists (SheetJS CE does not write data validation): a whole data column, or one cell by ref
      if (lists && lists.length) {
        const dv = lists.map((l) => {
          const col = XLSX.utils.encode_col(l.col || 0);
          const ref = l.ref || `${col}2:${col}${Math.max(2, (rows || []).length + 1)}`;
          return `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${ref}"><formula1>"${l.values.join(",")}"</formula1></dataValidation>`;
        }).join("");
        const block = `<dataValidations count="${lists.length}">${dv}</dataValidations>`;
        const at = xml.search(/<(hyperlinks|printOptions|pageMargins|pageSetup|headerFooter|rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing|picture|oleObjects|controls|webPublishItems|tableParts|extLst)[ >\/]/); // schema order: before all of these
        xml = at >= 0 ? xml.slice(0, at) + block + xml.slice(at) : xml.replace("</worksheet>", block + "</worksheet>");
      }
      e.content = new TextEncoder().encode(xml);
      e.size = e.content.length;
    });
    out = XLSX.CFB.write(zip, { fileType: "zip", type: "array" });
  } catch (err) { /* the file still opens, only without frozen panes */ }
  const bytes = out instanceof ArrayBuffer || ArrayBuffer.isView(out) ? new Uint8Array(out.buffer || out) : new Uint8Array(out);
  if (opts.bytes) return bytes; // for a file that goes inside a zip
  download(name, new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
}
