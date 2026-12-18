/** Live reading cards shared by the monitor, home, exercise and region pages. */
import { en } from "../lang/en";
import { historyTable } from "./trend";
import { enLive } from "../lang/en-live";
import { release, series, sourceStatus, type River } from "../data/live";
import { ageText, changeText, direction, periodText, sparkline, valueText } from "../lib/indicators";
import { fmtDate, fmtNum, fmtPct, fmtDateShort } from "../lib/format";
import { badge, esc } from "./dom";

const L = enLive.monitor;

function sourceLine(sourceId: string): string {
  const s = sourceStatus(sourceId);
  if (!s) return "";
  const flag = s.status === "stale" ? ` <span class="flag stale">${esc(L.stale)}</span>` : s.late ? ` <span class="flag late">${esc(L.late)}</span>` : "";
  const pub = s.published ? `${L.published} ${fmtDate(s.published)}` : s.latest_period ? `data to ${fmtDate(s.latest_period)}` : "";
  return `<p class="src-line"><a href="${esc(s.url)}" rel="noopener noreferrer" target="_blank">${esc(s.owner.split(" (")[0])}<span class="sr-only"> (opens in a new tab)</span></a>${s.table ? ` · ${esc(s.table)}` : ""}${pub ? ` · ${esc(pub)}` : ""}${flag}</p>`;
}

/** One indicator, fully explained. `compact` drops the three explanation lines. */
export function indicatorCard(id: string, compact = false, history = false): string {
  const s = series(id);
  const c = enLive.indicators[id];
  if (!s || !c) return "";
  const latest = s.latest;
  const dir = direction(s.change_pct);
  const arrow = { up: "▲", down: "▼", flat: "■", none: "" }[dir];
  return `<article class="ind-card" id="ind-${esc(id)}">
    <header><h3>${esc(c.title)}</h3>${badge("observed")}</header>
    <p class="ind-value">${esc(valueText(latest?.v, s.unit))}</p>
    <p class="ind-period">${latest ? esc(periodText(s.freq, latest.t, id)) : ""}</p>
    <p class="ind-change ${dir}">${arrow ? `<span aria-hidden="true">${arrow}</span> ` : ""}${esc(changeText(s.change_pct, s.year_ago?.t, s.freq))}</p>
    ${sparkline(s.points.slice(-36))}
    ${compact ? "" : `<p class="interpret">${esc(c.tell)}</p><details class="ind-more"><summary>${esc(L.cannot)}</summary><dl class="ind-dl"><dt>${esc(L.cannot)}</dt><dd>${esc(c.cannot)}</dd><dt>${esc(L.next)}</dt><dd>${esc(c.next)}</dd></dl></details>`}
    ${sourceLine(s.source)}
    ${history ? historyTable(id) : ""}
    ${!compact && c.cases?.length ? `<p class="ind-case">${c.cases.map(k=>`<a href="#/threats?c=${esc(k)}">${esc(en.cases[k].card)} →</a>`).join(" ")}</p>` : ""}
  </article>`;
}

export function riverRow(r: River, live?: { mean7: number | null; latestDay: string | null; failed?: boolean }, showLive = true): string {
  const cls = r.class;
  const shape = { much_below: "▼▼", below: "▼", usual: "■", above: "▲", much_above: "▲▲", unknown: "?" }[cls];
  const liveCell = live
    ? live.failed
      ? `<span class="meta">${esc(L.liveFail)}</span>`
      : live.mean7 === null
        ? "—"
        : `${fmtNum(live.mean7, 1)} m³/s${r.median_m3s ? ` (${fmtPct((100 * live.mean7) / r.median_m3s, 0)} of usual)` : ""}<br><span class="meta">to ${esc(live.latestDay ? fmtDateShort(live.latestDay) : "")}</span>`
    : `<span class="meta">—</span>`;
  return `<tr data-station="${esc(r.station)}">
    <th scope="row">${esc(r.name)}<br><span class="meta">${esc(r.station)} · ${r.years} reference years</span>${r.retained?`<br><strong class="flag stale">Last good reading</strong>`:""}</th>
    <td>${esc(r.area)}</td>
    <td>${r.current_7day_m3s === null ? "—" : `${fmtNum(r.current_7day_m3s, 1)} m³/s`}<br><span class="meta">to ${esc(r.latest_day ? fmtDateShort(r.latest_day) : "—")}</span></td>
    <td>${r.median_m3s === null ? "—" : `${fmtNum(r.median_m3s, 1)} m³/s`}</td>
    <td><span class="flow ${cls}"><span aria-hidden="true">${shape}</span> ${esc(L.flow[cls])}</span>${r.percentile !== null && cls !== "usual" ? `<br><span class="meta">${r.percentile >= 50 ? `higher than ${fmtNum(r.percentile, 0)}%` : `lower than ${fmtNum(100 - r.percentile, 0)}%`} of past years</span>` : ""}</td>
    ${showLive ? `<td class="live-cell">${liveCell}</td>` : ""}
  </tr>`;
}

export function riversTable(stations?: string[], showLive = false): string {
  const rv = release()?.rivers;
  if (!rv) return `<p class="notice">${esc(L.unavailable)}</p>`;
  const list = stations ? rv.stations.filter((r) => stations.includes(r.station)) : rv.stations;
  if (!list.length) return `<p class="notice">No gauge reading is available for this selection.</p>`;
  const y0 = Math.min(...list.map((r) => r.first_year ?? 9999));
  const y1 = Math.max(...list.map((r) => r.last_year ?? 0));
  return `<div class="table-wrap"><table class="rivers">
    <caption class="sr-only">${esc(L.riversTitle)}</caption>
    <thead><tr><th scope="col">${esc(L.colRiver)}</th><th scope="col">${esc(L.colArea)}</th><th scope="col">${esc(L.col7day)}</th><th scope="col">${esc(L.colMedian)}</th><th scope="col">${esc(L.colPct)}</th>${showLive ? `<th scope="col">${esc(L.colLive)}</th>` : ""}</tr></thead>
    <tbody>${list.map((r) => riverRow(r, undefined, showLive)).join("")}</tbody></table></div>
    <p class="meta">${esc(L.riversNote(y0, y1))}</p>${sourceLine("ON-12")}`;
}

export function alertsBlock(): string {
  const a = release()?.alerts;
  if (!a) return `<p class="notice">${esc(L.unavailable)}</p>`;
  return `<div data-region="alerts"><p class="meta">Collected ${esc(a.retrieved.replace("T"," ").replace("Z"," UTC"))}</p>${alertsList(a.alerts)}</div><p class="meta">${esc(L.alertsNote)}</p>${sourceLine("ON-13")}`;
}

export function alertsList(alerts: { name: string; type: string; areas: string[] }[]): string {
  if (!alerts.length) return `<p>${esc(L.alertsNone)}</p>`;
  return `<ul class="alerts">${alerts
    .map((x) => `<li><strong>${esc(x.name[0].toUpperCase() + x.name.slice(1))}</strong> <span class="meta">(${esc(x.type)}, ${x.areas.length} ${x.areas.length === 1 ? "area" : "areas"})</span><br><span class="areas">${esc(x.areas.slice(0, 8).join(" · "))}${x.areas.length > 8 ? " …" : ""}</span></li>`)
    .join("")}</ul>`;
}

export function hayTable(counties?: string[]): string {
  const h = release()?.hay;
  if (!h) return `<p class="notice">${esc(L.unavailable)}</p>`;
  const rows = counties ? h.counties.filter((c) => counties.includes(c.county)) : h.counties;
  return `<div class="table-wrap"><table class="hay">
    <caption class="sr-only">${esc(L.hayTitle)}</caption>
    <thead><tr><th scope="col">${esc(L.colCounty)}</th><th scope="col">${esc(L.colYield)}, ${h.year}</th><th scope="col">${esc(L.colBase)}</th><th scope="col">${esc(L.colShare)}</th></tr></thead>
    <tbody>${rows
      .map((c) => {
        const odd = c.pct_of_baseline !== null && (c.pct_of_baseline > 150 || c.pct_of_baseline < 40);
        const low = c.pct_of_baseline !== null && c.pct_of_baseline < 80;
        return `<tr${c.county === "Ontario" ? ' class="total"' : ""}><th scope="row">${esc(c.county)}</th><td>${c.yield === null ? "—" : fmtNum(c.yield, 2)}</td><td>${c.baseline_yield === null ? "—" : fmtNum(c.baseline_yield, 2)} <span class="meta">(${c.baseline_years} yrs)</span></td><td>${c.pct_of_baseline === null ? "—" : `<strong>${fmtPct(c.pct_of_baseline, 0)}</strong>`}${low && !odd ? ` <span class="flag low">below usual</span>` : ""}${odd ? `<br><span class="meta">${esc(L.hayFlag)}</span>` : ""}</td></tr>`;
      })
      .join("")}</tbody></table></div>${sourceLine("ON-16")}`;
}

export { ageText };
