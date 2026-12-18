import { release, series, sourceStatus, type Series } from "../data/live";
import { enLive } from "../lang/en-live";
import { fmtDate } from "../lib/format";
import { periodText, valueText } from "../lib/indicators";
import { toCsv } from "../lib/csv";
import { download, esc } from "./dom";

export const topics = [
  ["cpi_food_stores_on", "Groceries", "produce"],
  ["diesel_tor", "Diesel", "north"],
  ["fipi_feed_on", "Feed", "forage"],
  ["farm_grains_on", "Grains", "grain"],
];

export function stamp(id: string): string {
  const src = sourceStatus(id);
  if (!src) return "";
  const note = src.status !== "ok" ? "Last good data" : src.late ? "Past expected update" : "";
  return `<a href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">${esc(src.owner.split(" (")[0])} · ${esc(src.table)}</a>${note ? ` <strong class="flag stale">${note}</strong>` : ""}`;
}

function month(t: string): number {
  return Number(t.slice(0,4)) * 12 + Number(t.slice(5,7));
}

// A calendar gap breaks the line. Each point can also be read with the keyboard.
function graph(s: Series, id: string): string {
  const pts = s.points.filter(p => p.t <= (s.latest?.t ?? "")).slice(s.freq === "monthly" ? -36 : -16);
  const values = pts.flatMap(p => p.v == null ? [] : [p.v]);
  if (!values.length) return "";
  const hi = Math.max(...values), lo = Math.min(...values);
  const pad = (hi - lo) * .15 || 1;
  const first = month(pts[0].t), last = month(pts[pts.length - 1].t);
  const x = (i: number) => 49 + 437 * (month(pts[i].t) - first) / (last - first || 1);
  const y = (v: number) => 13 + 112 * (hi + pad - v) / (hi - lo + 2 * pad);
  const labels = [hi, (hi + lo) / 2, lo].filter((n,i,a) => a.indexOf(n) === i);
  const grid = labels.map(n => `<path d="M49 ${y(n)}H486" stroke="#dce5de" stroke-dasharray="4 3"/><text x="42" y="${y(n)+5}" text-anchor="end">${n.toFixed(1)}</text>`).join("");
  const dates = pts.map(p => periodText(s.freq,p.t,id));
  const line = pts.map((p,i) => {
    if (p.v == null) return "";
    const before = pts[i-1];
    const joins = before?.v != null && month(p.t) - month(before.t) === (s.freq === "monthly" ? 1 : 3);
    return `${joins ? "L" : "M"}${x(i)} ${y(p.v)}`;
  }).join("");
  const dots = pts.map((p,i) => p.v == null ? "" : `<circle data-dot="${i}" cx="${x(i)}" cy="${y(p.v)}" r="2.2" fill="#006e66"/>`).join("");
  const end = pts.length-1;
  const ticks = [...new Set([0,Math.floor(end/2),end])].map(i =>
    `<text text-anchor="${i === 0 ? "start" : i === end ? "end" : "middle"}" x="${x(i)}" y="150">${dates[i].slice(0,3)} ${pts[i].t.slice(0,4)}</text>`).join("");
  return `<div class="history-plot">
    <svg viewBox="0 0 500 158" role="img" aria-label="${esc(s.label)} · ${esc(s.unit)}. ${dates[0]} to ${dates[end]}. Use the slider below for individual readings.">
      ${grid}${ticks}<path d="${line}" fill="none" stroke="#006e66" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>${dots}
    </svg>
    <input type="range" aria-label="Read a period on the chart" min="0" max="${end}" value="${end}" step="1">
    <output for="read-period"></output>
  </div>`;
}

export function spotlight(requested: string | null): string {
  const available = topics.filter(([key]) => series(key)?.latest);
  if (!available.length) return `<aside class="spot"><h2>Ontario readings</h2><p>${esc(enLive.monitor.unavailable)}</p><a href="#/validation?signal=quotes">Explore historical prices →</a></aside>`;
  const [id,,caseId] = available.find(([key])=>key === requested) ?? available[0];
  const s = series(id)!;
  const check = id==="cpi_food_stores_on" ? "groceries" : id==="diesel_tor" ? "diesel" : null;
  const last = s.latest!;
  const change = s.change_pct;
  const headline = change === null ? "—" : (change > 0 ? "+" : "") + change.toFixed(1) + "%";
  return `<section class="spot" aria-labelledby="spot-title" data-topic="${id}">
    <h2 id="spot-title">${esc(enLive.indicators[id].title)}</h2>
    <div class="spot-number"><strong>${headline}</strong><span>${periodText(s.freq,last.t)}<br>${change === null ? "No year comparison" : "compared with a year earlier"}</span></div>
    <p class="plot-unit">${esc(s.unit)} · ${s.freq} levels</p>
    ${graph(s,id)}
    <p class="meta">${stamp(s.source)}${last.released ? " · Released " + fmtDate(last.released) : ""}</p>
    <div class="spot-actions"><a href="#/indicators?item=${id}">Read the indicator →</a>${check ? `<a href="#/validation?signal=${check}">Test past warnings →</a>` : ""}<a href="#/case/${caseId}">Try a related case →</a></div>
  </section>`;
}

export function bindChart(root: HTMLElement): void {
  const box = root.querySelector<HTMLElement>("[data-topic]");
  const range = box?.querySelector("input");
  if (!box || !range) return;
  const svg = box.querySelector("svg")!;
  const output = box.querySelector("output")!;
  const s = series(box.dataset.topic!)!;
  const pts = s.points.filter(p=>p.t<=s.latest!.t).slice(-Number(range.max)-1);
  const update = () => {
    const p = pts[Number(range.value)];
    const value = periodText(s.freq,p.t) + " · " + valueText(p.v,s.unit);
    output.textContent = value;
    range.setAttribute("aria-valuetext",value);
    svg.querySelectorAll("[data-dot]").forEach(dot=>dot.classList.toggle("current",dot.getAttribute("data-dot") === range.value));
  };
  range.id = "read-period";
  range.addEventListener("input",update);
  svg.addEventListener("pointermove",e=>{
    if (e.pointerType === "touch") return;
    const rect = svg.getBoundingClientRect();
    const fraction = ((e.clientX-rect.left)*500/rect.width-49)/437;
    const target = month(pts[0].t)+fraction*(month(pts[pts.length-1].t)-month(pts[0].t));
    range.value = String(pts.reduce((best,p,i)=>Math.abs(month(p.t)-target)<Math.abs(month(pts[best].t)-target)?i:best,0));
    update();
  });
  update();
}

export function historyTable(id: string): string {
  const s = series(id);
  if (!s) return "";
  return `<details class="series-data"><summary>Read or download the series</summary>
    <p class="meta">${esc(s.label)} · ${esc(s.unit)}</p>
    <button class="btn" data-export-series="${esc(id)}">Download CSV</button>
    <div class="table-wrap scan" tabindex="0"><table><thead><tr><th>Period</th><th>Value</th><th>Released</th></tr></thead>
    <tbody>${[...s.points].reverse().map(p=>`<tr><th scope="row">${esc(periodText(s.freq,p.t,id))}</th><td>${p.v ?? "Missing"}</td><td>${p.released ? fmtDate(p.released) : "—"}</td></tr>`).join("")}</tbody></table></div></details>`;
}

export function saveSeries(id: string): void {
  const s = series(id);
  if (!s) return;
  download(id+".csv",toCsv(["series","label","unit","period","value","released","source","table","release_id"],
    s.points.map(p=>[id,s.label,s.unit,p.t,p.v,p.released,s.source,s.table,release()?.release_id])));
}
