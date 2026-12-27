/* Finds the paragraph a provision cites in the text of its act (corpus/), from the reference as the mapping gives it:
   «ст. 8 ч. 2», «п. 14 розділу V», «пп. 108–109», «розд. II п. 6 Методичних рекомендацій ...», «додаток 2 до ...»,
   «ID.IM-04 (...)». Best effort: the reader is told the paragraph was found by its number, and can open the whole text.
   Used by the site in the browser and by engine/scripts/test_locate.js under node. */
(function (root) {
  "use strict";
  const ROMAN = "[IVXLC]+";
  const SUP = { "¹": 1, "²": 2, "³": 3, "⁴": 4, "⁵": 5, "⁶": 6, "⁷": 7, "⁸": 8, "⁹": 9 };

  // the text of a corpus file without its YAML header, as lines
  function lines(md) {
    let s = md.replace(/\r/g, "");
    if (s.startsWith("---\n")) { const e = s.indexOf("\n---\n", 4); if (e > 0) s = s.slice(e + 5); }
    return s.split("\n");
  }

  const lower = (s) => s.toLowerCase().replace(/[’ʼ']/g, "'");
  const norm = (s) => lower(s).replace(/[«»"“”]/g, "").replace(/\s+/g, " ");
  // the named document's first words as stems, since the reference declines them («Порядку», «рекомендацій»)
  const docStems = (doc) => doc.slice(0, 5).map((w) => norm(w).replace(/[^а-яіїєґa-z0-9']/g, "")).filter((w) => w.length > 2).map((w) => w.slice(0, Math.max(4, w.length - 3)));
  const hasStems = (text, stems) => stems.length > 0 && stems.every((st) => text.includes(st));
  // a Roman numeral typed with the Cyrillic «І» (and «Х»)
  const roman = (l) => l.replace(/^([ІIVХXLC]+)(?=[.\s]|$)/, (r) => r.replace(/І/g, "I").replace(/Х/g, "X"));

  // what the reference asks for
  function parse(ref) {
    const r = (ref || "").replace(/ /g, " ").replace(/[¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => `-${SUP[c]}`).trim();
    let first = r.split(";")[0]; // «п. 11(3) розділу III; п. 24(7) розділу VII»: the first place is enough to show
    const q = {};
    let m;
    // «постанова, п. 5»: the act's own points; «додаток, п. 23»: the points of the document it approves
    if ((m = first.match(/^(постанова|наказ|рішення),\s*(?=пп?\.)/))) { q.own = true; first = first.slice(m[0].length); }
    if ((m = first.match(/^додаток,\s*(?=пп?\.)/))) { q.appended = true; first = first.slice(m[0].length); }
    // EU acts (English text): «дод., п. 1.1» (the only annex), «дод. I ч. I п. 2 a)» (annex I, part I, point 2, letter a)
    if ((m = first.match(new RegExp(`^дод\\.(?:\\s+(${ROMAN}))?(?:\\s+ч\\.\\s*(${ROMAN}))?,?\\s*(?=п\\.)`)))) {
      q.euAnnex = m[1] || ""; q.euPart = m[2] || ""; first = first.slice(m[0].length);
      if ((m = first.match(/^п\.\s*(\d+(?:\.\d+)*)(?:\s+([a-z])\))?/))) { q.point = m[1]; if (m[2]) q.letter = m[2]; }
      return q;
    }
    // «розд. II п. 6 ...», «розд. II гл. 8 п. 11»: the section first, then the point
    if ((m = first.match(new RegExp(`^розд\\.\\s*(${ROMAN})\\s+(?:гл\\.\\s*(\\d+)(?:\\s+(?=пп?\\.)|(?=\\s*(?:[,;–]|$)))|(?=пп?\\.))`)))) { q.section = m[1]; if (m[2]) q.chapter = m[2]; first = first.slice(m[0].length); }
    // «додаток 2 до Методичних рекомендацій ...»: an annex
    if ((m = first.match(/^додат(?:ок|ки)\s+(\d+)(?:\s*[–—-]\s*\d+)?(?:\s*\([^)]*\))?(?:\s+до\s+([А-ЯІЇЄҐ][^(;]*))?/))) {
      q.annex = m[1];
      if (m[2]) q.doc = m[2].trim().split(/\s+/);
      return q;
    }
    if ((m = first.match(/\b([A-Z]{2}\.[A-Z]{2}-\d{2})\b/))) q.code = m[1];
    if ((m = first.match(/(?:^|\s)ст\.\s*(\d+(?:-\d+)?)/))) q.art = m[1];
    if ((m = first.match(/(?:^|\s)ч\.\s*(\d+)/))) q.part = m[1];
    if (q.art && (m = first.match(/п\.\s*([a-z])\)/))) q.letter = m[1]; // an EU article's point: «ст. 21 ч. 2 п. a)»
    if (!q.art && (m = first.match(/^(?:пп?\.|пункт[иі]?)\s*(\d+(?:[-.]\d+)*)(?:\s*\(\S+?\))?(?:\s*(?:[–—]|-(?=\s))\s*(\d+(?:[-.]\d+)*))?/))) {
      q.point = m[1];
      if (m[2]) q.to = m[2];
      // «пп. 1-3»: plural, so the hyphen is a range, not the point «1-3»
      else if (/^пп\./.test(first) && /^\d+-\d+$/.test(m[1])) {
        const [a, b] = m[1].split("-").map(Number);
        if (b > a) { q.point = String(a); q.to = String(b); }
      }
    }
    // «пп. 7 п. 274»: a sub-point of a point
    if ((m = first.match(/^пп\.\s*\d+\s+п\.\s*(\d+(?:-\d+)*)/))) { q.point = m[1]; q.to = null; }
    if (!q.section && (m = first.match(new RegExp(`розд(?:\\.|ілу|іл)\\s*(${ROMAN})\\b`)))) q.section = m[1];
    // the document a point belongs to, when the act approves one: «п. 9 Порядку оцінювання ...», «п. 7, п. 8 абз. перший Методичних ...»
    if ((m = first.match(/(?:^|[\s,])([А-ЯІЇЄҐ][а-яіїєґ'’]+(?:\s+[^;(«]*)?)/))) {
      const words = m[1].trim().split(/\s+/);
      if (!/^(Базов|Додат)/.test(words[0]) || words.length > 1) q.doc = words;
    }
    return q;
  }

  const POINT = (n) => new RegExp(`^${n.replace(/\./g, "\\.")}\\.?\\s+\\S`);
  const ANYPOINT = /^\d+(?:-\d+)*\.(?:\d+\.?)*\s+\S/;
  const SECTION = new RegExp(`^(?:Розділ\\s+|РОЗДІЛ\\s+)?(${ROMAN})(?:\\.\\s+\\S|\\s*$)`);

  // a numbered line that is a chapter heading rather than a point: short, and no sentence punctuation at the end
  const headingLike = (l) => l.length < 90 && !/[.:;,»)]$/.test(l.trim());

  function sectionRange(L, from, to, sec) {
    let a = -1;
    for (let i = from; i < to; i++) {
      const m = roman(L[i].trim().replace(/^(Розділ|РОЗДІЛ)\s+/, "")).match(SECTION);
      if (!m) continue;
      if (a < 0 && m[1] === sec) { a = i; continue; }
      if (a >= 0) return [a, i];
    }
    return a >= 0 ? [a, to] : null;
  }

  // «гл. 2» of a section: from its heading («2. Назва» without a full stop) to the next chapter's; null when the act has no such lines
  function chapterRange(L, from, to, n) {
    const head = (k, a) => { for (let i = a; i < to; i++) { const l = L[i].trim(); if (POINT(String(k)).test(l) && headingLike(l)) return i; } return -1; };
    const a = head(n, from + 1);
    if (a < 0) return null;
    const b = head(+n + 1, a + 1);
    return [a, b < 0 ? to : b];
  }

  // where the approved document starts: the ЗАТВЕРДЖЕНО whose title matches the document named in the reference, or the first
  function docStart(L, doc) {
    const marks = [];
    L.forEach((l, i) => { if (/^ЗАТВЕРДЖЕН[ОІА]/.test(l.trim())) marks.push(i); });
    if (doc && doc.length) {
      const stems = docStems(doc);
      // one file per approved document (an act in several parts) may start with its title and no ЗАТВЕРДЖЕНО
      // a file that is an annex («Додаток 2 до Методичних рекомендацій») names the document but is not it
      const annexFile = /^Додат(?:ок|ки)(?=\s|$)/.test((L.find((l) => l.trim()) || "").trim());
      for (const i of annexFile ? [] : marks.length ? marks : [0]) {
        if (hasStems(norm(L.slice(i, i + 25).join(" ")), stems)) return { at: i, matched: true };
      }
    }
    return { at: marks.length ? marks[0] : 0, matched: false };
  }

  // the block from line a to the next line of the same kind (another point, article, section)
  function blockFrom(L, a, end, stop) {
    let b = a + 1;
    while (b < end && !stop(L[b].trim()) && b - a < 80) b++;
    while (b > a + 1 && !L[b - 1].trim()) b--;
    return [a, b];
  }

  function findPoint(L, from, to, n) {
    const re = POINT(n);
    let fallback = -1;
    for (let i = from; i < to; i++) {
      const l = L[i].trim();
      if (!re.test(l)) continue;
      if (headingLike(l)) { if (fallback < 0) fallback = i; continue; }
      return i;
    }
    return fallback;
  }

  // a lettered point «(a)» inside a block, for EU texts
  function letterIn(L, a, b, letter) {
    const re = new RegExp(`^\\(${letter}\\)\\s`);
    for (let i = a; i < b; i++) if (re.test(L[i].trim())) return [i, blockFrom(L, i, b, (l) => /^\([a-z]{1,2}\)\s/.test(l))[1]];
    return null;
  }
  // EU annex: «ANNEX» or «ANNEX I», then «Part I …», then the point «(2)» or «1.1.», then the letter
  function locateEuAnnex(L, q) {
    const end = L.length;
    const a = L.findIndex((l) => (q.euAnnex ? new RegExp(`^ANNEX\\s+${q.euAnnex}$`) : /^ANNEX$/).test(l.trim()));
    if (a < 0) return null;
    let from = a, to = L.findIndex((l, i) => i > a && /^ANNEX(\s|$)/.test(l.trim()));
    if (to < 0) to = end;
    if (q.euPart) {
      const p = L.findIndex((l, i) => i > a && i < to && new RegExp(`^Part\\s+${q.euPart}(\\s|$)`, "i").test(l.trim()));
      if (p >= 0) { from = p; const z = L.findIndex((l, i) => i > p && i < to && /^Part\s+[IVX]+(\s|$)/i.test(l.trim())); if (z >= 0) to = z; }
    }
    if (!q.point) return { start: from, end: Math.min(to, from + 60), how: "annex", matched: true };
    const re = new RegExp(`^(?:\\(${q.point.replace(/\./g, "\\.")}\\)|${q.point.replace(/\./g, "\\.")}\\.?)\\s+\\S`);
    const stop = (l) => /^\(\d+\)\s/.test(l) || /^\d+\.(?:\d+\.)?\s+\S/.test(l) && !l.startsWith(q.point + ".");
    for (let i = from; i < to; i++) {
      if (!re.test(L[i].trim())) continue;
      const b = blockFrom(L, i, to, (l) => stop(l) && !l.startsWith(q.point + "."))[1];
      if (q.letter) { const h = letterIn(L, i, b, q.letter); if (h) return { start: h[0], end: h[1], how: "point", matched: true }; }
      return { start: i, end: b, how: "point", matched: true };
    }
    return null;
  }

  function locate(md, ref) {
    const L = lines(md);
    const q = parse(ref);
    const end = L.length;
    const stopPoint = (l) => ANYPOINT.test(l) || SECTION.test(roman(l)) || /^ЗАТВЕРДЖЕН/.test(l) || /^Додат(?:ок|ки)\s+\d/.test(l);
    if (q.euAnnex !== undefined) return locateEuAnnex(L, q);
    if (q.annex) {
      const re = new RegExp(`^Додат(?:ок|ки)\\s+${q.annex}\\b`);
      const stems = q.doc ? docStems(q.doc) : [];
      for (let i = 0; i < end; i++) {
        if (!re.test(L[i].trim())) continue;
        if (stems.length && !hasStems(norm(L.slice(i, i + 10).join(" ")), stems)) continue;
        const [, b] = blockFrom(L, i, end, (l) => /^Додат(?:ок|ки)\s+\d/.test(l));
        return { start: i, end: Math.min(b, i + 60), how: "annex", matched: stems.length > 0 };
      }
      return null;
    }
    if (q.code) {
      const i = L.findIndex((l) => l.replace(/\b([A-Z]{2})\. (?=[A-Z]{2}-\d)/g, "$1.").includes(q.code)); // «GV. RM-02»: a space some editions put into the code
      if (i >= 0) return { start: i, end: blockFrom(L, i, end, (l) => /\b[A-Z]{2}\.[A-Z]{2}-\d{2}\b/.test(l))[1], how: "code", matched: true };
    }
    if (q.art) {
      const re = new RegExp(`^(?:Стаття|Article)\\s+${q.art}\\.?(?:\\s|$)`);
      const a = L.findIndex((l) => re.test(l.trim()));
      if (a < 0) return null;
      const [, b] = blockFrom(L, a, end, (l) => /^(?:Стаття|Article)\s+\d/.test(l) || /^(Розділ|РОЗДІЛ|CHAPTER)\s/.test(l));
      if (q.part) {
        const p = findPoint(L, a + 1, b, q.part);
        if (p >= 0) {
          const pb = blockFrom(L, p, b, (l) => ANYPOINT.test(l))[1];
          if (q.letter) { const h = letterIn(L, p, pb, q.letter); if (h) return { start: h[0], end: h[1], how: "part", matched: true }; }
          return { start: p, end: pb, how: "part", matched: true };
        }
      }
      return { start: a, end: b, how: "article", matched: true };
    }
    if (q.chapter && !q.point) {
      const r = sectionRange(L, 0, end, q.section), c = r && chapterRange(L, r[0], r[1], q.chapter);
      return c ? { start: c[0], end: Math.min(c[1], c[0] + 60), how: "chapter", matched: true } : null;
    }
    if (q.point) {
      const ds = docStart(L, q.doc);
      let from = ds.at, to = end;
      if (q.own) { from = 0; to = ds.at > 0 ? ds.at : end; }
      if (q.section) { const r = sectionRange(L, from, to, q.section) || sectionRange(L, 0, end, q.section); if (r) [from, to] = r; }
      if (q.chapter) { const c = chapterRange(L, from, to, q.chapter); if (c) [from, to] = [c[0] + 1, c[1]]; }
      let a = findPoint(L, from, to, q.point);
      if (a < 0 && (from > 0 || to < end)) a = findPoint(L, 0, end, q.point);
      if (a < 0) return null;
      let b;
      if (q.to) {
        const z = findPoint(L, a + 1, Math.max(to, a + 1), q.to);
        b = z >= 0 ? blockFrom(L, z, end, stopPoint)[1] : blockFrom(L, a, end, stopPoint)[1];
      } else b = blockFrom(L, a, end, stopPoint)[1];
      return { start: a, end: b, how: q.to ? "range" : "point", matched: ds.matched };
    }
    return null;
  }

  // an act kept in several files (parts): the part whose title matches the document named in the reference wins
  function locateIn(texts, ref) {
    let first = null;
    for (let k = 0; k < texts.length; k++) {
      const hit = locate(texts[k], ref);
      if (!hit) continue;
      hit.part = k;
      if (hit.matched) return hit;
      if (!first) first = hit;
    }
    return first;
  }

  const api = { lines, parse, locate, locateIn };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KrLocate = api;
})(this);
