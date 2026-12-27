// A reader for the small subset of YAML the test fixtures use (<country>/tests/golden/golden_personas.yaml,
// <country>/tests/parity/parity_cases.yaml), so the Node tests need no dependency: block mappings and sequences by
// indentation, «# comments» on lines of their own, plain or quoted scalars, and flow values written as JSON ([...], {...}).
// Anything else throws, so a fixture that strays from the subset fails loudly rather than reading wrong.
// The files stay ordinary YAML: python3 -c "import yaml; yaml.safe_load(open(F))" reads them the same way.
"use strict";

function scalar(s, where) {
  if (s === "") return null;
  if (s[0] === "[" || s[0] === "{" || s[0] === '"') {
    try { return JSON.parse(s); } catch (e) { throw new Error(`${where}: not JSON: ${s.slice(0, 60)}`); }
  }
  if (s[0] === "'") return s.slice(1, -1).replace(/''/g, "'");
  if (/^-?\d+(\.\d+)?$/.test(s)) return +s;
  if (s === "true" || s === "false") return s === "true";
  if (s === "null" || s === "~") return null;
  if (/^[&*!|>%@`]/.test(s)) throw new Error(`${where}: unsupported YAML: ${s.slice(0, 60)}`);
  return s;
}

function parse(text, file = "yaml") {
  const lines = [];
  text.split("\n").forEach((raw, i) => {
    if (/^\s*(#|$)/.test(raw)) return;
    if (/\t/.test(raw.match(/^\s*/)[0])) throw new Error(`${file}:${i + 1}: tab in indentation`);
    // comments only on lines of their own: a trailing «# …» would stay part of the value
    lines.push({ ind: raw.match(/^ */)[0].length, s: raw.trim(), n: i + 1 });
  });
  let pos = 0;
  const where = (l) => `${file}:${l.n}`;
  function block(ind) {
    const l = lines[pos];
    if (!l || l.ind < ind) return null;
    return l.s.startsWith("- ") || l.s === "-" ? seq(l.ind) : map(l.ind);
  }
  function seq(ind) {
    const out = [];
    while (pos < lines.length && lines[pos].ind === ind && (lines[pos].s.startsWith("- ") || lines[pos].s === "-")) {
      const l = lines[pos];
      const rest = l.s.slice(1).trim();
      if (!rest) { pos++; out.push(block(ind + 1)); continue; }
      if (/^[^"'[{][^:]*:(\s|$)/.test(rest)) { // "- key: value": a mapping whose first key is on the dash line
        lines[pos] = { ind: ind + 2, s: rest, n: l.n };
        out.push(map(ind + 2));
      } else { pos++; out.push(scalar(rest, where(l))); }
    }
    return out;
  }
  function map(ind) {
    const out = {};
    while (pos < lines.length && lines[pos].ind === ind && !lines[pos].s.startsWith("- ")) {
      const l = lines[pos];
      const m = l.s.match(/^([^"'[{][^:]*?):(?:\s+(.*))?$/);
      if (!m) throw new Error(`${where(l)}: expected «key: value»`);
      pos++;
      const key = m[1].trim();
      if (key in out) throw new Error(`${where(l)}: duplicate key ${key}`);
      out[key] = m[2] !== undefined && m[2] !== "" ? scalar(m[2], where(l)) : block(ind + 1);
    }
    if (pos < lines.length && lines[pos].ind > ind) throw new Error(`${where(lines[pos])}: unexpected indentation`);
    return out;
  }
  const doc = block(0);
  if (pos < lines.length) throw new Error(`${where(lines[pos])}: unexpected line`);
  return doc;
}

module.exports = { parse };
