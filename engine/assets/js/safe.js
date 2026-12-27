/* Compliant ISMS Kreslenyk: the site's guards for what it writes out and what it puts into the page (SECURITY.md).
 *   csvCell(v)        one CSV cell, quoted when needed, with a cell a spreadsheet would run as a formula made text
 *   csvPlain(v)       the reverse of that one change, for files the site reads back (review files, outcomes)
 *   sanitizeHtml(el)  strips <script> and other active elements, on*= attributes and javascript: links from HTML
 *                     already parsed into el (the rendered Markdown pages: repo-authored, but HTML goes in as HTML)
 * Shared with node tests (engine/scripts/test_safe.js), like engine.js and locate.js. */
(function (root) {
  "use strict";

  // OWASP «CSV injection»: Excel and LibreOffice read a cell that starts with =, +, -, @, a tab or a CR as a formula
  // (=HYPERLINK(...), DDE). A leading ' makes it text, and they do not show the quote. A lone sign (the «-» placeholder,
  // the «=» operator) and a plain number (-3, +380, 0.5) are not formulas and stay as they are.
  const FORMULA_START = /^[=+\-@\t\r]/;
  const PLAIN_NUMBER = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/;
  const isFormula = (s) => s.length > 1 && FORMULA_START.test(s) && !PLAIN_NUMBER.test(s);
  function csvSafe(v) {
    const s = String(v == null ? "" : v);
    return isFormula(s) ? "'" + s : s;
  }
  function csvCell(v) {
    const s = csvSafe(v);
    return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }
  // a cell this site wrote with csvSafe: the text the person typed
  function csvPlain(v) {
    const s = String(v == null ? "" : v);
    return s.charAt(0) === "'" && isFormula(s.slice(1)) ? s.slice(1) : s;
  }

  // A link or source the page must not follow: javascript:, vbscript:, and data: other than a picture (an SVG can
  // carry a script, so not that). Browsers ignore tabs, newlines and leading blanks and control characters in a scheme.
  function unsafeUrl(v) {
    const s = String(v == null ? "" : v).replace(/[\u0000- \u007f-\u009f]+/g, "").toLowerCase();
    if (/^(javascript|vbscript):/.test(s)) return true;
    return /^data:/.test(s) && !/^data:image\/(png|gif|jpe?g|webp|avif);/.test(s);
  }
  const DROP = "script, iframe, frame, frameset, object, embed, applet, base, meta, link, style, template, noscript, form";
  const URL_ATTRS = ["href", "src", "srcset", "action", "formaction", "xlink:href", "poster", "background", "data", "ping"];
  function sanitizeHtml(el) {
    el.querySelectorAll(DROP).forEach((n) => n.remove());
    el.querySelectorAll("*").forEach((n) => {
      [...n.attributes].forEach((a) => {
        const name = a.name.toLowerCase();
        // style="" too: the site's Content-Security-Policy blocks inline styles, so they would only fill the console
        if (name.startsWith("on") || name === "style" || (URL_ATTRS.includes(name) && unsafeUrl(a.value))) n.removeAttribute(a.name);
      });
    });
    return el;
  }

  const api = { csvCell, csvSafe, csvPlain, isFormula, unsafeUrl, sanitizeHtml };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KrSafe = api;
})(this);
