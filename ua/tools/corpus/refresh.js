/* Kreslenyk: corpus refresh, run as a bookmarklet on zakon.rada.gov.ua or cip.gov.ua in the owner's own browser.

   It takes the list of texts in ua/corpus/ (data/corpus-refresh.json on the site, or the copy built into the
   bookmarklet if the site cannot be reached from this page), fetches those served by the site it runs on, one at a
   time with a pause, and compares them with the ledger: zakon.rada print pages by the «Редакція від ...» line,
   cip.gov.ua files by sha256. It then saves a zip with the changed (or all) files and manifest.json, for
   python3 ua/tools/corpus/corpus.py import ZIP.

   It only reads public pages the browser can already open; it stops at the first sign of a block or a check page
   and never tries to get past one. build.py turns this file into the bookmarklet (tools/corpus-refresh.html). */
(function () {
  "use strict";
  const LIST_URL = "__SITE__data/corpus-refresh.json";
  const BUILT_IN = __LIST__;
  const PAUSE = [5000, 9000]; // ms between requests, at random in this range
  const ID = "kreslenyk-refresh";
  if (document.getElementById(ID)) return;

  // ---------------------------------------------------------------- the panel
  const box = document.createElement("div");
  box.id = ID;
  box.style.cssText = "position:fixed;z-index:2147483647;right:16px;bottom:16px;width:440px;max-height:70vh;overflow:auto;" +
    "background:#fff;color:#111;border:2px solid #1f5c99;font:14px/1.45 system-ui,sans-serif;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.25)";
  box.innerHTML = `<b>Кресленик: оновлення корпусу</b> <button type="button" data-a="close" style="float:right">×</button>
    <p data-r="status">Завантаження переліку…</p>
    <p><button type="button" data-a="run" disabled>Перевірити</button> <button type="button" data-a="stop" disabled>Зупинити</button>
    <label><input type="checkbox" data-r="all"> зберегти всі, не лише змінені</label></p>
    <p><button type="button" data-a="save" disabled>Зберегти zip</button></p>
    <ol data-r="log" style="padding-left:20px;margin:6px 0;font-size:12px"></ol>`;
  document.body.appendChild(box);
  const $ = (sel) => box.querySelector(sel);
  const status = (s) => { $('[data-r="status"]').textContent = s; };
  const logLine = (s, color) => { const li = document.createElement("li"); li.textContent = s; if (color) li.style.color = color; $('[data-r="log"]').appendChild(li); li.scrollIntoView({ block: "nearest" }); };

  // ---------------------------------------------------------------- the list
  const host = location.host.replace(/^www\./, "");
  let items = [];
  const results = [];
  let stop = false;

  function forHere(list) {
    return (list.items || []).filter((it) => { try { return new URL(it.url).host.replace(/^www\./, "") === host; } catch (e) { return false; } });
  }
  fetch(LIST_URL, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .catch(() => BUILT_IN)
    .then((list) => {
      items = forHere(list);
      status(items.length
        ? `${items.length} текстів з ${host} (перелік від ${list.generated}). Перевірка займе близько ${Math.ceil((items.length * 7) / 60)} хв; сторінку не закривайте.`
        : `Для ${host} у переліку немає текстів. Запустіть на zakon.rada.gov.ua або cip.gov.ua.`);
      $('[data-a="run"]').disabled = !items.length;
    });

  // ---------------------------------------------------------------- checking
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  function editionOf(text) {
    const m = text.replace(/\s+/g, " ").match(/Редакція від (\d\d\.\d\d\.\d{4})(?:, підстава\s*[-—]\s*(\S+))?/);
    return m ? `ред. ${m[1]}${m[2] ? `, підстава — ${m[2]}` : ""}` : "";
  }
  function extOf(res, it) {
    const cd = res.headers.get("content-disposition") || "";
    const m = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i);
    const name = m ? decodeURIComponent(m[1]) : "";
    const e = (name.match(/\.([a-z0-9]{2,5})$/i) || [])[1];
    if (e) return e.toLowerCase();
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("html")) return "html";
    if (ct.includes("pdf")) return "pdf";
    if (ct.includes("wordprocessingml")) return "docx";
    if (ct.includes("msword")) return "doc";
    return it.format || "bin";
  }

  async function run() {
    stop = false;
    $('[data-a="run"]').disabled = true; $('[data-a="stop"]').disabled = false;
    let failures = 0;
    for (let i = results.length; i < items.length && !stop; i++) {
      const it = items[i];
      const label = `${it.source_id}${it.part ? "/" + it.part : ""}`;
      status(`${i + 1} з ${items.length}: ${label}`);
      let rec = { source_id: it.source_id, part: it.part, url: it.url, edition_was: it.edition, sha256_was: it.sha256, fetched: new Date().toISOString().slice(0, 10) };
      try {
        const res = await fetch(it.url, { credentials: "include" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        const ext = extOf(res, it);
        rec.sha256_now = hex(await crypto.subtle.digest("SHA-256", buf));
        rec.ext = ext;
        if (ext === "html") {
          const text = new TextDecoder("utf-8").decode(buf);
          // a block or check page instead of the act: stop here, never try to get past it
          if (!/Постійна адреса|zakon\.rada\.gov\.ua\/go\//.test(text) && /captcha|заблоков|access denied|are you a robot|не робот/i.test(text)) throw new Error("сторінка перевірки або блокування");
          // a line break after each block, so the edition line does not run into the next paragraph
          const doc = new DOMParser().parseFromString(text.replace(/<\/(p|div|h\d|li|tr|td|br)\s*>|<br\s*\/?>/gi, "$&\n"), "text/html");
          if ((doc.body ? doc.body.textContent : "").length < 500) throw new Error("сторінка майже порожня");
          rec.edition_now = editionOf(doc.body.textContent);
          rec.status = rec.edition_now === (it.edition || "") ? "same" : "changed";
        } else {
          rec.status = rec.sha256_now === it.sha256 ? "same" : "changed";
        }
        rec.data = buf;
        failures = 0;
        logLine(`${label}: ${rec.status === "same" ? "без змін" : `ЗМІНЕНО${rec.edition_now !== undefined ? ` (${it.edition || "—"} → ${rec.edition_now || "—"})` : ""}`}`, rec.status === "same" ? "#555" : "#a33");
      } catch (e) {
        rec.status = "error"; rec.error = String(e.message || e);
        logLine(`${label}: помилка — ${rec.error}`, "#a33");
        failures++;
      }
      results.push(rec);
      $('[data-a="save"]').disabled = false;
      if (failures >= 2) { status(`Зупинено: дві помилки поспіль (можливо, сайт обмежив доступ). Збережіть те, що є, і продовжіть пізніше.`); break; }
      if (i + 1 < items.length && !stop) await sleep(PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]));
    }
    const n = (s) => results.filter((r) => r.status === s).length;
    if (failures < 2) status(`${stop ? "Зупинено" : "Готово"}: перевірено ${results.length} з ${items.length}; змінено ${n("changed")}, без змін ${n("same")}, помилок ${n("error")}.`);
    $('[data-a="run"]').disabled = results.length >= items.length; $('[data-a="run"]').textContent = "Продовжити";
    $('[data-a="stop"]').disabled = true;
  }

  // ---------------------------------------------------------------- zip (stored, no compression) and saving
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true);
      c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const size = central.reduce((n, p) => n + p.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, size, true); e.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: "application/zip" });
  }
  function save() {
    const all = $('[data-r="all"]').checked;
    const files = [];
    const manifest = { tool: "kreslenyk-corpus-refresh", version: 1, host, created: new Date().toISOString(), mode: all ? "all" : "changed", items: [] };
    for (const r of results) {
      const { data, ...m } = r;
      if (data && (all || r.status === "changed")) {
        m.file = `${r.source_id}${r.part ? "." + r.part : ""}.${r.ext}`;
        files.push({ name: m.file, data });
      }
      manifest.items.push(m);
    }
    files.unshift({ name: "manifest.json", data: new TextEncoder().encode(JSON.stringify(manifest, null, 1)) });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(zip(files));
    a.download = `kreslenyk-refresh-${host.split(".")[0]}-${manifest.created.slice(0, 10)}.zip`;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    status(`Збережено ${files.length - 1} файлів і manifest.json. Далі: python3 ua/tools/corpus/corpus.py import ${a.download}`);
  }

  box.addEventListener("click", (e) => {
    const a = e.target.dataset && e.target.dataset.a;
    if (a === "close") { stop = true; box.remove(); }
    if (a === "run") run();
    if (a === "stop") { stop = true; status("Зупиняю після поточного тексту…"); }
    if (a === "save") save();
  });
})();
