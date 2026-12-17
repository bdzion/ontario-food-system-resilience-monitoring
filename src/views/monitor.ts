import { en } from "../lang/en";
import { market, quoteMeta, registry, type Indicator } from "../data";
import { fmtCad, fmtDate, fmtDateShort, fmtPct } from "../lib/format";
import { latestChange, type Week } from "../lib/prices";
import { badge, cite, esc, panel } from "../ui/dom";
import { go, replaceParams, type Route } from "../ui/router";
import type { View } from "./types";

const M = en.monitor;
const SERIES = ["tomatoes-otv-on", "peppers-red-on", "carrots-jumbo-on"];

/** Line chart of weekly means. Incomplete weeks break the line and are marked as gaps. */
function chart(ws: Week[], highlight: string | null): string {
  const W = 760, H = 270, L = 56, Rr = 16, T = 26, B = 40;
  const vals = ws.filter((w) => w.mean !== null).map((w) => w.mean!);
  const span = Math.max(...vals) - Math.min(...vals);
  const step = [1, 2, 5, 10, 20, 50].find((s) => span / s <= 5) ?? 100;
  const lo = Math.floor(Math.min(...vals) / step) * step;
  const hi = Math.ceil(Math.max(...vals) / step) * step;
  const x = (i: number) => L + ((W - L - Rr) * i) / Math.max(1, ws.length - 1);
  const y = (v: number) => T + ((H - T - B) * (hi - v)) / Math.max(1, hi - lo);
  const segs: string[] = [];
  let cur: string[] = [];
  ws.forEach((w, i) => {
    if (w.mean === null) {
      if (cur.length) segs.push(cur.join(" "));
      cur = [];
    } else cur.push(`${x(i).toFixed(1)},${y(w.mean).toFixed(1)}`);
  });
  if (cur.length) segs.push(cur.join(" "));
  const gaps = ws
    .map((w, i) => (w.mean === null ? `<rect class="gap-band" x="${(x(i) - 4).toFixed(1)}" y="${T}" width="8" height="${H - T - B}"><title>Week of ${esc(fmtDate(w.monday))}: ${w.quoteDays} quote days, no weekly value</title></rect>` : ""))
    .join("");
  const ticks: string[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(`<g><line class="grid" x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(0)}</text></g>`);
  const months = ws
    .map((w, i) => (w.monday.slice(8) <= "07" && (i === 0 || ws[i - 1].monday.slice(5, 7) !== w.monday.slice(5, 7)) ? `<text x="${x(i)}" y="${H - B + 18}" text-anchor="middle">${esc(fmtDateShort(w.monday).split(" ")[0])}${w.monday.slice(5, 7) === "01" || i === 0 ? ` ${w.monday.slice(0, 4)}` : ""}</text>` : ""))
    .join("");
  const hl = highlight ? ws.findIndex((w) => w.monday === highlight) : -1;
  const hlMark = hl >= 0 && ws[hl].mean !== null ? `<circle class="hl" cx="${x(hl)}" cy="${y(ws[hl].mean!)}" r="6"/>` : "";
  const last = ws.length - 1;
  const lastLabel = ws[last].mean !== null ? `<text class="direct" x="${x(last) - 4}" y="${y(ws[last].mean!) - 10}" text-anchor="end">${esc(fmtCad(ws[last].mean))}</text>` : "";
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="chart-t chart-d" preserveAspectRatio="xMidYMid meet">
    <title id="chart-t">${esc(M.chartTitle)}</title>
    <desc id="chart-d">${esc(M.chartNote)} A table of the same values follows the chart.</desc>
    <text x="8" y="14" class="axis-title">CAD per package</text>
    ${ticks.join("")}${gaps}
    ${segs.map((pts) => `<polyline class="line" points="${pts}"/>`).join("")}
    ${hlMark}${lastLabel}
    <g class="months">${months}</g>
  </svg>`;
}

function catalogue(list: Indicator[], f: { q: string; d: string; a: string; dq: string }): string {
  const match = (r: Indicator) =>
    (!f.d || r.domain === f.d) &&
    (!f.a || r.evidence === f.a) &&
    (!f.q || `${r.id} ${r.indicator} ${r.unit_and_definition} ${r.geography}`.toLowerCase().includes(f.q.toLowerCase())) &&
    (!f.dq || r.decision_and_caveat.toLowerCase().includes(f.dq.toLowerCase()));
  const rows = list.filter(match);
  return `<p class="meta" role="status">${esc(M.shown(rows.length, list.length))}</p>
    <div class="table-wrap"><table class="catalogue">
    <thead><tr><th scope="col">${esc(M.colId)}</th><th scope="col">${esc(M.colIndicator)}</th><th scope="col">${esc(M.colDefinition)}</th><th scope="col">${esc(M.colGeo)}</th><th scope="col">${esc(M.colCadence)}</th><th scope="col">${esc(M.colAccess)}</th><th scope="col">${esc(M.colDecision)}</th></tr></thead>
    <tbody>${rows
      .map(
        (r) =>
          `<tr><td>${esc(r.id)}</td><th scope="row">${esc(r.indicator)}</th><td>${esc(r.unit_and_definition)}</td><td>${esc(r.geography)}</td><td>${esc(r.target_cadence)}</td><td><span class="access a-${esc(r.evidence)}">${esc(M.status[r.evidence] ?? r.evidence)}</span></td><td>${esc(r.decision_and_caveat)} ${r.source_ids.length ? cite(r.source_ids) : ""}</td></tr>`,
      )
      .join("")}</tbody></table></div>`;
}

export function monitorView(route: Route): View {
  const p = route.params;
  const series = SERIES.includes(p.get("s") ?? "") ? p.get("s")! : SERIES[0];
  const fromCase = p.get("from");
  const meta = quoteMeta();
  const sm = meta.series[series];
  const filters = { q: p.get("q") ?? "", d: p.get("d") ?? "", a: p.get("a") ?? "", dq: p.get("dq") ?? "" };

  const marketPanel = panel("monitoring", () => {
    const m = market();
    const ws = m.weeks.filter((w) => w.series === series);
    const ch = latestChange(m.weeks, series)!;
    const week = ws.find((w) => w.monday === p.get("w")) ?? ch.to;
    return `
      <article class="observation">
        <p>${badge("calculated")} <strong>${esc(M.headline(sm.label, fmtDate(ch.from.monday), fmtDate(ch.to.monday), fmtCad(ch.from.mean), fmtCad(ch.to.mean), fmtPct(ch.pct, 1, true)))}</strong> ${cite([41, 42])}</p>
        <p>${badge("unknown")} ${esc(M.nextCheck)}</p>
        <p class="meta">${esc(M.spec)}: ${esc(`${sm.variety}, ${sm.grade}, ${sm.package}, ${sm.province}, ${sm.market}`)}. ${esc(M.snapshotLine(meta.source_snapshot_retrieved_utc.replace("T", " ").replace("Z", "")))}</p>
        <p><a href="#/case/produce${fromCase === "produce" ? "?step=2" : ""}">${esc(M.useInCase)} →</a></p>
      </article>
      ${m.problems.length ? `<p class="notice">${esc(en.evidence.rowProblems(m.problems.length))}</p>` : ""}
      <figure class="chart-fig">
        <figcaption><strong>${esc(M.chartTitle)}</strong>, ${esc(sm.label)}, CAD per ${esc(sm.package.replace("Ctn", "carton,"))}. ${esc(M.chartNote)}</figcaption>
        ${chart(ws, week.monday)}
      </figure>
      <div class="week-pick">
        <label for="week">${esc(M.weekPick)}</label>
        <select id="week" data-week>${ws
          .map((w) => `<option value="${w.monday}"${w.monday === week.monday ? " selected" : ""}>${esc(fmtDate(w.monday))}${w.complete ? "" : ` (${esc(M.incomplete.toLowerCase())}, ${w.quoteDays} days)`}</option>`)
          .join("")}</select>
      </div>
      <div class="table-wrap"><table>
        <caption>${esc(M.quotesTitle(fmtDate(week.monday)))}</caption>
        <thead><tr><th scope="col">${esc(M.colDate)}</th><th scope="col">${esc(M.colLow)}</th><th scope="col">${esc(M.colHigh)}</th><th scope="col">${esc(M.colMid)}</th></tr></thead>
        <tbody>${week.quotes.map((q) => `<tr><th scope="row">${esc(fmtDate(q.date))}</th><td>${esc(fmtCad(q.low))}</td><td>${esc(fmtCad(q.high))}</td><td>${esc(fmtCad(q.mid))}</td></tr>`).join("")}</tbody>
        <tfoot><tr><th scope="row">${esc(M.colMean)}</th><td colspan="3">${week.complete ? esc(fmtCad(week.mean)) : esc(`${M.incomplete}: ${week.quoteDays} of 5 weekdays. No weekly value.`)}</td></tr></tfoot>
      </table></div>
      <details class="table-alt"><summary>${esc(M.tableTitle)}</summary>
        <div class="table-wrap"><table><thead><tr><th scope="col">${esc(M.colWeek)}</th><th scope="col">${esc(M.colDays)}</th><th scope="col">${esc(M.colMean)}</th></tr></thead>
        <tbody>${ws.map((w) => `<tr><th scope="row">${esc(fmtDate(w.monday))}</th><td>${w.quoteDays}</td><td>${w.complete ? esc(fmtCad(w.mean)) : esc(M.incomplete)}</td></tr>`).join("")}</tbody></table></div>
      </details>`;
  });

  const reg = registry();
  const domains = [...new Set(reg.map((r) => r.domain))].sort();
  const access = Object.keys(M.status);
  const opt = (v: string, label: string, sel: string) => `<option value="${esc(v)}"${v === sel ? " selected" : ""}>${esc(label)}</option>`;

  const html = `
    <h1 id="page-title" tabindex="-1">${esc(M.title)}</h1>
    <p class="lede">${esc(M.intro)}</p>
    <fieldset class="seg-control">
      <legend>${esc(M.pick)}</legend>
      ${SERIES.map((s) => `<label class="seg${s === series ? " on" : ""}"><input type="radio" name="series" value="${s}" data-series ${s === series ? "checked" : ""}> ${esc(meta.series[s].label)}</label>`).join("")}
    </fieldset>
    ${marketPanel}
    <section class="catalogue-box" aria-labelledby="cat-title">
      <h2 id="cat-title">${esc(M.catalogueTitle)}</h2>
      <p>${esc(M.catalogueIntro)}</p>
      <div class="filters">
        <label>${esc(M.search)} <input type="search" data-filter="q" value="${esc(filters.q)}"></label>
        <label>${esc(M.domain)} <select data-filter="d">${opt("", M.all, filters.d)}${domains.map((d) => opt(d, d, filters.d)).join("")}</select></label>
        <label>${esc(M.availability)} <select data-filter="a">${opt("", M.all, filters.a)}${access.map((a) => opt(a, M.status[a], filters.a)).join("")}</select></label>
        <label>${esc(M.decisionSearch)} <input type="search" data-filter="dq" value="${esc(filters.dq)}"></label>
      </div>
      <div data-region="catalogue">${panel("catalogue", () => catalogue(reg, filters))}</div>
    </section>`;

  return {
    title: M.title,
    crumbs: [[M.title, "#/monitor"], [sm.label]],
    html,
    nav: "monitor",
    reset: () => go(["monitor"]),
    mount: (root) => {
      const state = () => ({ s: series, w: p.get("w"), from: fromCase, ...filters });
      root.addEventListener("change", (e) => {
        const el = e.target as HTMLInputElement | HTMLSelectElement;
        if (el.matches("[data-series]")) go(["monitor"], { ...state(), s: el.value, w: null });
        else if (el.matches("[data-week]")) go(["monitor"], { ...state(), w: el.value });
      });
      root.addEventListener("input", (e) => {
        const el = e.target as HTMLInputElement | HTMLSelectElement;
        const key = el.dataset.filter as keyof typeof filters | undefined;
        if (!key) return;
        filters[key] = el.value;
        replaceParams(["monitor"], { ...state(), [key]: el.value });
        const region = root.querySelector('[data-region="catalogue"]');
        if (region) region.innerHTML = catalogue(reg, filters);
      });
    },
  };
}
