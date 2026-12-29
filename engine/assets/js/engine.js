/* Compliant ISMS Kreslenyk: who an act and its provisions apply to, and which controls they drive.
 * Pure functions over the loaded data, with no DOM: the site (site/*.js) and the regression test
 * (engine/scripts/test_soa.js) run the same code. Browser: window.KrEngine; Node: require("./engine.js"). */
(function (root) {
  "use strict";

  const listOf = (s) => (s || "").split(";").filter(Boolean);
  const IN_EFFECT = (st) => st === "in_force";

  // The indexes the engine needs, built from the tables as loaded (rows of objects). D is filled in place.
  function indexCore(D, { sources, sectors, appl, provs, maps, country }) {
    const by = (rows, key = "id") => Object.fromEntries(rows.map((r) => [r[key], r]));
    D.sources = sources;
    D.sourceById = by(sources);
    D.sectors = sectors.sort((a, b) => +a.sort - +b.sort);
    D.sectorById = by(sectors);
    D.parents = {}; D.children = {};
    // whoever is in a sector is presumed to be in the sectors its «implies» names (a public body holds official information)
    D.presumed = sectors.flatMap((x) => listOf(x.implies).map((to) => [x.id, to]));
    sectors.forEach((x) => {
      D.parents[x.id] = listOf(x.parent);
      D.parents[x.id].forEach((pid) => (D.children[pid] = D.children[pid] || []).push(x.id));
    });
    D.euWays = (country && country.eu_ways) || {}; // the EU-market codes that mean a contract or an establishment (euWays)
    // categories that are closed lists: a broader category never brings them, only a tick of their own (country.json)
    D.closedLists = new Set((country && country.closed_lists) || []);
    D.applBySource = {};
    D.unverifiedAppl = 0;
    appl.forEach((r) => {
      (D.applBySource[r.source_id] = D.applBySource[r.source_id] || []).push(r);
      if (r.verified !== "yes") D.unverifiedAppl++;
    });
    D.provById = by(provs);
    D.provsBySource = {};
    provs.forEach((p) => (D.provsBySource[p.source_id] = D.provsBySource[p.source_id] || []).push(p));
    D.mappings = maps;
    D.drivingProv = new Set(maps.filter((m) => m.control_id && m.relationship !== "no_relationship").map((m) => m.provision_id));
    return D;
  }

  function create(D) {
    // the reader's sectors plus everything broader, and the presumed ones; null = no profile (everything)
    function expandedSectors(sectors) {
      if (!sectors.length) return null;
      const out = new Set(["general"]);
      const up = (id) => { if (out.has(id) || !D.sectorById[id]) return; out.add(id); D.parents[id].forEach(up); };
      sectors.forEach(up);
      // until nothing changes: a presumed code can itself bring a presumption (the Defence Forces hold information for
      // official use, so they are a public body for it), and the result must not depend on the order of data/sectors.csv
      for (let n = -1; n !== out.size;) { n = out.size; D.presumed.forEach(([ifId, thenId]) => { if (out.has(ifId)) up(thenId); }); }
      return out;
    }
    // selected sectors plus everything narrower (for provisions that apply to a sub-group only)
    function selectedDown(sectors) {
      const out = new Set(["general"]);
      const picked = new Set(sectors);
      // a reader who ticked a narrower industry code under a ticked parent (a bank under «Фінансовий сектор») is that
      // sub-group, not every other one: descend only into the ticked children. A public body that ticked a status code
      // («Органи влади та ОМС») keeps descending into the information codes, but not into the main NCS bodies.
      const down = (id) => {
        if (out.has(id)) return;
        out.add(id);
        const kids = D.children[id] || [];
        const groupOf = (k) => (D.sectorById[k] || {}).group;
        // a state or municipal enterprise ticks «Державний сектор» without a status code under it: it is not an authority,
        // a main NCS body or a holder of information it did not tick, so it gets only the children it picked
        if (groupOf(id) === "status" && kids.length && !kids.some((k) => groupOf(k) === "status" && picked.has(k))) {
          kids.filter((k) => picked.has(k)).forEach(down);
          return;
        }
        const chosen = groupOf(id) === "industry" ? kids.filter((k) => picked.has(k)) : [];
(chosen.length ? chosen : kids.filter((k) => !D.closedLists.has(k) || picked.has(k))).forEach(down);
      };
      sectors.forEach(down);
      (expandedSectors(sectors) || []).forEach((id) => out.add(id));
      return out;
    }
    const rowRequires = (a) => listOf(a.requires);
    // "except" rules: a row does not apply to a reader in an excepted sector (e.g. an order for everyone but banks, which have a regulator of their own),
    // unless the reader is also in an "unless" sector (a bank with state secrets). For a provision term, "unless" counts only
    // when the term names that sector, so a bank sees only the state-secret provisions.
    function rowApplies(a, exp, termPos) {
      if (!exp.has(a.sector_id) || !rowRequires(a).every((id) => exp.has(id))) return false;
      if (!listOf(a.except).some((id) => exp.has(id))) return true;
      return listOf(a.unless).some((id) => exp.has(id) && (!termPos || termPos.includes(id)));
    }
    function sourceApplies(src, exp) {
      if (!exp) return true;
      return (D.applBySource[src.id] || []).some((a) => rowApplies(a, exp));
    }
    // How sure it is that an act reaches the reader (data/applicability.csv, «confidence»): "" when a row without a mark
    // applies; "low" when binding acts refer to the document only in general terms or its force is not confirmed
    // (AUTH-63); "potential" when no binding act refers to it for this reader at all
    function sourceConfidence(src, exp) {
      const got = exp ? (D.applBySource[src.id] || []).filter((a) => rowApplies(a, exp)).map((a) => a.confidence || "") : [];
      return !got.length || got.includes("") ? "" : got.includes("low") ? "low" : "potential";
    }
    // The link to the EU market (sector group «eu»): an EU act reaches a reader only through it, so its
    // applicability rows name an EU-market code (data/sectors.csv) as the sector or in «requires».
    const isEu = (id) => !!D.sectorById[id] && D.sectorById[id].group === "eu";
    // an EU act that binds the reader directly: one of its rows holds with the reader's EU-market codes
    const euDirect = (src, exp) => !!exp && !!src && src.scope === "reference" && sourceApplies(src, exp);
    // How an EU act reaches the reader, or, without a profile, any reader: «outside» (it applies outside the EU), «contract»,
    // «establishment». The country says which EU-market codes mean the last two (country.json, «eu_ways»); the rest are «outside».
    const EU_WAYS = ["outside", "contract", "establishment"];
    function euWays(src, exp) {
      const got = new Set();
      if (src && src.scope === "reference") (D.applBySource[src.id] || []).filter((a) => !exp || rowApplies(a, exp))
        .forEach((a) => [a.sector_id, ...rowRequires(a)].filter(isEu).forEach((id) => got.add(D.euWays[id] || "outside")));
      return EU_WAYS.filter((w) => got.has(w));
    }
    // for orientation (the EU tab of a reader who named no link to the EU market): a row holds if its own sector
    // or requirements, leaving the EU-market codes out, fit the reader; a row that names only EU-market codes does not
    function sourceAppliesLoose(src, exp) {
      if (!exp) return true;
      return (D.applBySource[src.id] || []).some((a) => {
        const need = [a.sector_id].concat(rowRequires(a)).filter((id) => id && !isEu(id));
        if (!need.length || !need.every((id) => exp.has(id))) return false;
        return !listOf(a.except).some((id) => exp.has(id)) || listOf(a.unless).some((id) => exp.has(id));
      });
    }
    function ancestorsOf(id) {
      const out = new Set();
      const up = (x) => { if (out.has(x)) return; out.add(x); (D.parents[x] || []).forEach(up); };
      up(id);
      return out;
    }
    // st: the reader's switches { sectors, rec, scope, repealed, pending, context, records }.
    // forSources=false: the controls table (acts in force with scope "core" drive controls, and EU acts that bind the
    // reader directly through a link to the EU market). In the register's list of the country's own acts such EU acts stand with the
    // country's own; the EU tab lists every EU act that fits the reader, directly or for orientation.
    function sourceVisible(src, exp, forSources, st) {
      if (!src) return false;
      if (!forSources) {
        if (!IN_EFFECT(src.status)) return false;
        if (src.scope !== "core" && !euDirect(src, exp)) return false;
      } else {
        if (src.scope !== st.scope && !(st.scope === "core" && euDirect(src, exp))) return false;
        if (src.status === "repealed" && !st.repealed) return false;
        if ((src.status === "draft" || src.status === "not_yet_in_force") && !st.pending) return false;
        if (!st.context && src.role !== "requirements") return false;
        // a records-management act stays out of the list unless it drives a control for this reader: a lock without its act is unexplained
        if (src.domain === "records" && !st.records
          && !(exp && (D.provsBySource[src.id] || []).some((p) => D.drivingProv.has(p.id) && provisionVisible(p, exp, st)))) return false;
      }
      if (!st.rec && src.binding !== "mandatory") return false;
      // a potentially applicable act goes with the recommended ones: it locks nothing
      if (!st.rec && sourceConfidence(src, exp) === "potential") return false;
      if (forSources && st.scope === "reference") return sourceApplies(src, exp) || sourceAppliesLoose(src, exp);
      return sourceApplies(src, exp);
    }
    // applies_to, the only parser of it: ';' = any of the terms; '+' = every part of a term; '!' = the reader must not be
    // in that sector. The terms that fit a reader (exp: the expanded profile, down: selectedDown).
    function termsFor(applies, exp, down) {
      return applies.split(";").filter((term) => term.split("+").filter(Boolean).every((x) => (x.startsWith("!") ? !exp.has(x.slice(1)) : down.has(x))));
    }
    function provisionVisible(p, exp, st) {
      if (!p || !sourceVisible(D.sourceById[p.source_id], exp, false, st)) return false;
      // a provision the act only recommends (methodological recommendations inside a binding act) goes with the recommended acts
      if (!st.rec && p.provision_type === "recommendation") return false;
      if (!exp || !p.applies_to) return true;
      // a term counts only if an applicability row that covers it (its sector or a broader one) applies to the reader
      const down = selectedDown(st.sectors);
      const rows = D.applBySource[p.source_id] || [];
      return termsFor(p.applies_to, exp, down).some((term) => {
        const parts = term.split("+").filter(Boolean);
        const pos = parts.filter((x) => !x.startsWith("!"));
        const cover = rows.filter((a) => !pos.length || pos.some((x) => ancestorsOf(x).has(a.sector_id)));
        return !cover.length || cover.some((a) => rowApplies(a, exp, pos) && (st.rec || a.confidence !== "potential"));
      });
    }
    const isDraft = (m) => m.review_status === "draft" || m.review_status === "ai_draft";
    // control id -> the mappings that drive it for this reader
    function driversFor(fw, exp, includeDrafts, st) {
      const out = {};
      D.mappings.forEach((m) => {
        if (m.framework_id !== fw || m.relationship === "no_relationship") return;
        if (!m.control_id || (!includeDrafts && isDraft(m))) return;
        const p = D.provById[m.provision_id];
        if (!provisionVisible(p, exp, st)) return;
        (out[m.control_id] = out[m.control_id] || []).push(m);
      });
      return out;
    }
    return { expandedSectors, selectedDown, rowRequires, rowApplies, sourceApplies, sourceConfidence, isEu, euDirect, euWays, sourceAppliesLoose, ancestorsOf, sourceVisible, termsFor, provisionVisible, driversFor, isDraft };
  }

  const api = { indexCore, create, listOf, IN_EFFECT };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KrEngine = api;
})(this);
