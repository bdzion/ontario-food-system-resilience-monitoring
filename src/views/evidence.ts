import { researchNav } from "../ui/research";
import { en } from "../lang/en";
import { RELEASE, RELEASE_LABEL, market, rawFiles, sources } from "../data";
import { holdValue, parseField } from "../lib/calc";
import { toCsv } from "../lib/csv";
import { fmtCad, fmtDate, fmtPct } from "../lib/format";
import { screen } from "../lib/prices";
import { announce, badge, cite, download, esc, legend, panel, rich, sourceHtml } from "../ui/dom";
import { go, replaceParams, type Route } from "../ui/router";
import type { View } from "./types";
import { enLive } from "../lang/en-live";
import { release } from "../data/live";
import { ageText } from "../lib/indicators";

const SRC = enLive.sources;

function sourcesPanel(): string {
  const r = release();
  const rows = r
    ? r.sources
        .map(
          (s) => `<tr class="st-${s.status}"><th scope="row"><a href="${esc(s.url)}" rel="noopener noreferrer" target="_blank">${esc(s.label)}<span class="sr-only"> (opens in a new tab)</span></a><br><span class="meta">${esc(s.id)} · ${esc(s.table)} · ${esc(s.licence)}</span></th><td>${esc(s.owner)}</td><td><span class="flag ${s.status}">${esc(SRC.status[s.status])}</span>${s.note ? `<br><span class="meta">${esc(s.note)}</span>` : ""}</td><td>${s.latest_period ? esc(fmtDate(s.latest_period)) : "—"}<br><span class="meta">${esc(s.frequency)}</span></td><td>${esc(s.published ? `${ageText(s.age_days)} (${fmtDate(s.published)})` : ageText(s.age_days))}${s.late ? `<br><span class="flag late">${esc(enLive.monitor.late)}</span>` : ""}</td></tr>`,
        )
        .join("")
    : "";
  return `<section id="sources" aria-labelledby="sources-status-title" tabindex="-1">
    <h2 id="sources-status-title">${esc(SRC.title)}</h2>
    <p>${esc(SRC.intro)}</p>
    ${r ? `<p class="meta">${esc(enLive.monitor.asOf(fmtDate(r.generated_at.slice(0, 10)), r.sources_ok, r.sources_total))} Update ${esc(r.release_id)}.</p>
    <div class="table-wrap"><table class="sources-status"><thead><tr><th scope="col">${esc(SRC.colSource)}</th><th scope="col">${esc(SRC.colOwner)}</th><th scope="col">${esc(SRC.colStatus)}</th><th scope="col">${esc(SRC.colLatest)}</th><th scope="col">${esc(SRC.colAge)}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="notice">${esc(enLive.monitor.unavailable)}</p>`}
    <h3>${esc(SRC.planned)}</h3>
    <div class="table-wrap"><table><thead><tr><th scope="col">${esc(SRC.colSource)}</th><th scope="col">${esc(SRC.colOwner)}</th><th scope="col">Why it is not connected yet</th></tr></thead><tbody>${SRC.plannedList.map(([a, b, c]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td><td>${rich(c)}</td></tr>`).join("")}</tbody></table></div>
  </section>`;
}

const E = en.evidence;
const THRESHOLDS = [5, 10, 15, 20];

function screenPanel(h: number): string {
  const m = market();
  const s = screen(m.triples, h);
  const cells: [string, string, string][] = [
    [E.flags, String(s.flags), "calculated"],
    [E.hits, String(s.tp), "calculated"],
    [E.falseFlags, String(s.fp), "calculated"],
    [E.misses, String(s.fn), "calculated"],
    [E.quiet, String(s.tn), "calculated"],
  ];
  return `
    <p class="screen-summary" aria-live="polite">${esc(E.screenSummary(h, s.flags, s.tp, s.events, s.fn))}</p>
    <div class="table-wrap"><table class="screen">
      <caption>${esc(E.signal)} ${h}% · ${esc(E.target)} · n = ${s.n}</caption>
      <thead><tr>${cells.map(([k]) => `<th scope="col">${esc(k)}</th>`).join("")}<th scope="col">${rich("{{term:precision|Precision}}")}</th><th scope="col">${rich("{{term:recall|Recall}}")}</th><th scope="col">${rich("{{term:baseRate|Base rate}}")}</th></tr></thead>
      <tbody><tr>${cells.map(([, v]) => `<td>${v}</td>`).join("")}<td>${esc(fmtPct(s.precision))}<br><span class="meta">${esc(E.of(s.tp, s.flags))}</span></td><td>${esc(fmtPct(s.recall))}<br><span class="meta">${esc(E.of(s.tp, s.events))}</span></td><td>${esc(fmtPct((100 * s.events) / s.n))}<br><span class="meta">${esc(E.of(s.events, s.n))}</span></td></tr></tbody>
    </table></div>`;
}

function screenCsv(): string {
  const m = market();
  return toCsv(
    ["release", "signal_pct", "target_pct", "n", "flags", "tp", "fp", "fn", "tn", "precision_pct", "recall_pct", "base_rate"],
    THRESHOLDS.map((h) => {
      const s = screen(m.triples, h);
      return [RELEASE, h, s.target, s.n, s.flags, s.tp, s.fp, s.fn, s.tn, s.precision?.toFixed(1) ?? "", s.recall?.toFixed(1) ?? "", `${s.events}/${s.n}`];
    }),
  );
}

interface HoldForm {
  cost: string;
  avoided: string;
  success: string;
  disruption: string;
}
const HOLD_DEFAULT: HoldForm = { cost: "300", avoided: "1500", success: "80", disruption: "25" };

function holdResult(f: HoldForm): string {
  const rule = { integer: false, allowBlank: false };
  const cost = parseField(f.cost, rule);
  const avoided = parseField(f.avoided, rule);
  const success = parseField(f.success, { ...rule, max: 100 });
  const disruption = parseField(f.disruption, { integer: false, allowBlank: true, max: 100 });
  const bad = [cost, avoided, success, disruption].find((r) => !r.ok);
  if (bad && !bad.ok) return `<p class="notice" role="alert">${esc(en.errors.field[bad.error])} ${esc(en.fixInput)}</p>`;
  const v = (r: typeof cost) => (r.ok ? r.value : null);
  const res = holdValue({ cost: v(cost)!, avoided: v(avoided)!, success: v(success)! / 100, disruption: v(disruption) === null ? null : v(disruption)! / 100 });
  return `<dl class="derived">
    <dt>${esc(E.holdBreak)}</dt><dd>${badge("calculated")} ${res.breakEven === null ? esc(E.holdNever) : `<strong>${esc(fmtPct(res.breakEven * 100))}</strong> <span class="meta">= fee ÷ (chance of delivery × loss avoided)</span>`}</dd>
    <dt>${esc(E.holdEv)}</dt><dd>${res.expected === null ? `${badge("unknown")} ${esc(E.holdEvNone)}` : `${badge("calculated")} <strong>${esc(fmtCad(res.expected, 0))}</strong> <span class="meta">= ${esc(f.disruption)}% × ${esc(f.success)}% × ${esc(fmtCad(Number(f.avoided), 0))} − ${esc(fmtCad(Number(f.cost), 0))}</span>`}</dd>
  </dl>`;
}

function holdPanel(f: HoldForm): string {
  const field = (k: keyof HoldForm, label: string, help = "") =>
    `<label class="hold-field"><span>${esc(label)}</span><input data-hold="${k}" inputmode="decimal" value="${esc(f[k])}" autocomplete="off">${help ? `<span class="meta">${esc(help)}</span>` : ""}</label>`;
  return `<section id="hold" class="hold" aria-labelledby="hold-title" tabindex="-1">
    <h2 id="hold-title">${esc(E.holdTitle)}</h2>
    <p>${esc(E.holdIntro)} ${badge("assumed")}</p>
    <div class="two-col">
      <div>
        ${field("cost", E.holdCost)}
        ${field("avoided", E.holdAvoided)}
        ${field("success", E.holdSuccess)}
        ${field("disruption", E.holdDisruption, E.holdNoProb)}
        <p><button type="button" class="linkish" data-hold-reset>${esc(E.holdTest)}</button></p>
      </div>
      <div aria-live="polite" data-region="hold">${holdResult(f)}</div>
    </div>
    <h3>${esc(E.holdAssumptions)}</h3>
    <ul>${E.holdAssumptionList.map((x) => `<li>${esc(x)}</li>`).join("")}<li>${esc(E.holdAlt)}</li></ul>
    <h3>${esc(E.holdWho)}</h3>
    <ul>${E.holdWhoList.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
  </section>`;
}

function sourceIndex(q: string, owner: string): string {
  const list = sources().filter((s) => (!owner || s.owner === owner) && (!q || `${s.id} ${s.owner} ${s.title} ${s.locator}`.toLowerCase().includes(q.toLowerCase())));
  return `<p class="meta" role="status">${esc(E.sourcesShown(list.length, sources().length))}</p>
    <ol class="source-list">${list.map((s) => `<li value="${s.id}" id="src-${s.id}"><span class="src-id">${s.id}</span><div>${sourceHtml(s.id)}</div></li>`).join("")}</ol>`;
}

export function evidenceView(route: Route): View {
  const p = route.params;
  const h = THRESHOLDS.includes(Number(p.get("t"))) ? Number(p.get("t")) : 10;
  const hold: HoldForm = { ...HOLD_DEFAULT };
  const srcQ = { q: p.get("sq") ?? "", owner: p.get("so") ?? "" };
  const owners = [...new Set(sources().map((s) => s.owner))].sort();

  const html = `
    ${researchNav("evidence")}
    <h1 id="page-title" tabindex="-1">${esc(E.title)}</h1>
    <p class="lede">${esc(E.intro)}</p>
    <section aria-labelledby="labels-title">
      <h2 id="labels-title">${esc(E.labelsTitle)}</h2>
      ${legend()}
    </section>

    ${sourcesPanel()}

    <section id="screen" aria-labelledby="screen-title" class="screen-box" tabindex="-1">
      <h2 id="screen-title">${esc(E.screenTitle)}</h2>
      <p>${esc(E.screenIntro)} ${cite([41, 42])}</p>
      <fieldset class="seg-control">
        <legend>${esc(E.signal)}</legend>
        ${THRESHOLDS.map((t) => `<label class="seg${t === h ? " on" : ""}"><input type="radio" name="threshold" value="${t}" data-threshold ${t === h ? "checked" : ""}> ${t}%</label>`).join("")}
      </fieldset>
      <div data-region="screen">${panel("price screen", () => screenPanel(h))}</div>
      <p class="meta">${esc(E.sample)}</p>
      <p class="notice">${esc(E.exploratory)}</p>
      <p><button type="button" class="btn" data-dl="screen">${esc(E.downloadScreen)}</button> <a href="#/snapshot">See the weekly prices behind the test</a></p>
    </section>

    ${holdPanel(hold)}

    <section aria-labelledby="methods-title">
      <h2 id="methods-title">${esc(E.methodsTitle)}</h2>
      ${E.methods.map(([k, v]) => `<details><summary>${esc(k)}</summary><p>${esc(v)}</p></details>`).join("")}
    </section>

    <section aria-labelledby="data-title">
      <h2 id="data-title">${esc(E.dataTitle)}</h2>
      <p>${esc(E.dataIntro)} ${esc(en.foot.release(RELEASE_LABEL))}</p>
      <ul class="downloads">${Object.keys(rawFiles)
        .map((f) => `<li><button type="button" class="linkish" data-dl="${esc(f)}">${esc(f)}</button></li>`)
        .join("")}</ul>
      <p class="meta">${esc(en.downloads.note)}</p>
    </section>

    <section aria-labelledby="sources-title">
      <h2 id="sources-title">${esc(E.sourcesTitle)}</h2>
      <p>${esc(E.sourcesIntro(sources().length, fmtDate(RELEASE)))}</p>
      <div class="filters">
        <label>${esc(E.sourceFilter)} <input type="search" data-src="q" value="${esc(srcQ.q)}"></label>
        <label>${esc(E.sourceOwner)} <select data-src="owner"><option value="">${esc(en.monitor.all)}</option>${owners.map((o) => `<option${o === srcQ.owner ? " selected" : ""}>${esc(o)}</option>`).join("")}</select></label>
      </div>
      <div data-region="sources">${panel("source index", () => sourceIndex(srcQ.q, srcQ.owner))}</div>
    </section>`;

  return {
    title: E.title,
    crumbs: [[E.title]],
    html,
    nav: "evidence",
    reset: () => go(["evidence"]),
    mount: (root) => {
      const panelId = p.get("panel");
      if (panelId === "hold" || panelId === "sources" || panelId === "screen") {
        const el = root.querySelector<HTMLElement>(`#${panelId}`);
        el?.scrollIntoView();
        el?.focus();
      }
      const params = () => ({ t: h === 10 ? null : h, sq: srcQ.q, so: srcQ.owner });
      root.addEventListener("change", (e) => {
        const el = e.target as HTMLInputElement;
        if (el.matches("[data-threshold]")) go(["evidence"], { ...params(), t: el.value });
      });
      root.addEventListener("input", (e) => {
        const el = e.target as HTMLInputElement;
        if (el.dataset.hold) {
          hold[el.dataset.hold as keyof HoldForm] = el.value;
          const r = root.querySelector('[data-region="hold"]');
          if (r) r.innerHTML = holdResult(hold);
        } else if (el.dataset.src) {
          if (el.dataset.src === "q") srcQ.q = el.value;
          else srcQ.owner = el.value;
          replaceParams(["evidence"], params());
          const r = root.querySelector('[data-region="sources"]');
          if (r) r.innerHTML = sourceIndex(srcQ.q, srcQ.owner);
        }
      });
      root.addEventListener("click", (e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>("[data-dl],[data-hold-reset]");
        if (!el) return;
        if (el.dataset.dl === "screen") download(`ontario-lab-price-screen-${RELEASE}.csv`, screenCsv());
        else if (el.dataset.dl) download(el.dataset.dl, rawFiles[el.dataset.dl], el.dataset.dl.endsWith(".json") ? "application/json" : "text/csv;charset=utf-8");
        else {
          Object.assign(hold, HOLD_DEFAULT);
          root.querySelectorAll<HTMLInputElement>("[data-hold]").forEach((i) => (i.value = hold[i.dataset.hold as keyof HoldForm]));
          const r = root.querySelector('[data-region="hold"]');
          if (r) r.innerHTML = holdResult(hold);
          announce(E.holdTest);
        }
      });
    },
  };
}
