/**
 * Section 4: possible timelines. For each threat, the same worked example
 * played three ways: act on the first warning, wait, or rely on a backup that
 * falls through. Every day and amount is recalculated from data/scenarios.json.
 */
import { enPages } from "../lang/en-pages";
import { en } from "../lang/en";
import { scenarios, type Scenario } from "../data";
import { THREAT_ORDER } from "../data/links";
import { runOnce, type DailyResult, type DeadlineResult } from "../lib/calc";
import { facts, fill, paramsOf, type Facts, type Outcome } from "../lib/timeline";
import { fmtDate } from "../lib/format";
import { badge, cite, esc } from "../ui/dom";
import type { Route } from "../ui/router";
import type { View } from "./types";
import { pageHead } from "../ui/layout";

const TL = enPages.timelines;
const K = TL.key;

type Path = "early" | "wait" | "fails";

function arrivalOf(c: Scenario, path: Path): number | null {
  return path === "early" ? c.early_day : path === "wait" ? c.late_day : null;
}

function amount(c: Scenario, x: number): string {
  return `${x.toLocaleString("en-CA")} ${en.cases[c.id].unitShort}`;
}

function resultText(c: Scenario, o: Outcome): string {
  if (!Number.isFinite(o.unmet)) return "—";
  if (o.unmet === 0) return TL.noShort;
  return TL.short(amount(c, o.unmet), o.days);
}

function row(c: Scenario, f: Facts, path: Path): string {
  const arrival = arrivalOf(c, path);
  const res = runOnce(paramsOf(c), arrival) as DailyResult | DeadlineResult;
  const cells: string[] = [];
  for (let d = 0; d <= f.horizon; d++) {
    let cls = "tl-cell";
    if (res.kind === "daily" && res.ledger[d]?.unmet > 0) cls += " short";
    if (res.kind === "deadline" && f.due !== null && d > f.due) cls += " after";
    const marks: string[] = [];
    if (d === 0) marks.push(`<span class="mk warn" title="${esc(K.warning)}">◆</span>`);
    if (arrival !== null && d === arrival) {
      const late = (f.model === "deadline" && f.due !== null && d > f.due) || (f.model === "daily_stock" && f.first !== null && d > f.first);
      marks.push(`<span class="mk ${late ? "late" : "arrive"}" title="${esc(late ? K.late : K.arrive)}">▲</span>`);
    }
    if (f.model === "deadline" && f.due !== null && d === f.due) marks.push(`<span class="mk due" title="${esc(K.short)}">⚑</span>`);
    cells.push(`<span class="${cls}">${marks.join("")}</span>`);
  }
  const label = path === "early" ? TL.early : path === "wait" ? TL.wait : TL.fails;
  const o = f.outcomes[path];
  return `<div class="tl-row tl-${path}">
    <p class="tl-label">${esc(label)}</p>
    <div class="tl-track" style="--n:${f.horizon + 1}" aria-hidden="true">${cells.join("")}</div>
    <p class="tl-result"><strong>${esc(o.unmet === 0 ? "✓ " : "✗ ")}${esc(resultText(c, o))}</strong></p>
  </div>`;
}

function axis(f: Facts): string {
  const cells: string[] = [];
  for (let d = 0; d <= f.horizon; d++) {
    const win = f.window !== null && d === f.window;
    const short = f.model === "daily_stock" && f.first !== null && d === f.first;
    cells.push(`<span class="tl-day${win ? " win" : ""}${short ? " out" : ""}">${d}</span>`);
  }
  return `<div class="tl-row tl-axis"><p class="tl-label">${esc(TL.dayLabel(0).replace(" 0", ""))}</p><div class="tl-track" style="--n:${f.horizon + 1}" aria-hidden="true">${cells.join("")}</div><p class="tl-result"></p></div>`;
}

function realStrip(c: Scenario): string {
  if (!c.evidence.length) return "";
  return `<details class="tl-real">
    <summary>${esc(TL.realTitle)}</summary>
    <p class="meta">${esc(TL.realNote)}</p>
    <ol class="tl-dates">${c.evidence
      .map((e) => `<li><span class="tl-date">${esc(fmtDate(e.available_from))}</span> ${esc(e.observed)} ${cite([e.source_id])} ${badge("observed")}</li>`)
      .join("")}</ol>
  </details>`;
}

function caseBlock(c: Scenario, i: number): string {
  const f = facts(c);
  const k = TL.cases[c.id];
  const name = enPages.threats.cards[c.id].name;
  const daily = f.model === "daily_stock";
  const sr = [
    `${TL.early}: ${resultText(c, f.outcomes.early)}.`,
    `${TL.wait}: ${resultText(c, f.outcomes.wait)}.`,
    `${TL.fails}: ${resultText(c, f.outcomes.fails)}.`,
  ].join(" ");
  return `<article class="tl-case" id="tl-${c.id}" aria-labelledby="tlh-${c.id}">
    <h2 id="tlh-${c.id}"><span class="threat-n inline" aria-hidden="true">${i + 1}</span> ${esc(name)}</h2>
    <p>${esc(fill(k.summary, f.vals))} ${badge("assumed")}</p>
    <div class="tl-figure" role="img" aria-label="${esc(sr)}">
      ${axis(f)}
      ${row(c, f, "early")}
      ${row(c, f, "wait")}
      ${row(c, f, "fails")}
    </div>
    <p class="tl-marks meta">${f.window !== null ? `<span class="win-key">${esc(K.window)}: ${esc(TL.dayLabel(f.window).toLowerCase())}</span>` : ""}${daily && f.first !== null ? ` · <span class="out-key">${esc(K.short)}: ${esc(TL.dayLabel(f.first).toLowerCase())}</span>` : ""}${!daily && f.due !== null ? ` · ${esc(K.short)}: ${esc(TL.dayLabel(f.due).toLowerCase())}` : ""}</p>
    <p class="tl-lesson">${esc(fill(k.lesson, { ...f.vals, eu: amount(c, f.outcomes.early.unmet), wu: amount(c, f.outcomes.wait.unmet) }))}</p>
    <p class="meta">${esc(TL.failsNote)}</p>
    <div class="try-day">
      <label for="arrival-${c.id}">If you wait, when does the backup arrive?</label>
      <input type="range" id="arrival-${c.id}" data-arrival="${c.id}" min="${c.early_day}" max="${Math.max(c.late_day,f.horizon)}" value="${c.late_day}" step="1">
      <output for="arrival-${c.id}" id="result-${c.id}"></output>
      <p class="meta">“Make the call” uses the selected day for the waiting option. The comparison above keeps its original dates.</p>
    </div>
    ${realStrip(c)}
    <p class="threat-links"><a class="btn primary" href="#/case/${c.id}">${esc(TL.exercise)} →</a> <a href="#/case/${c.id}?step=4" class="call-link" id="call-${c.id}">Make the call →</a> <span class="meta">${esc(TL.exerciseNote)}</span></p>
  </article>`;
}

export function timelinesView(route?: Route): View {
  const all = scenarios();
  const target = route?.params.get("c") ?? null;
  const html = `
    ${pageHead({ eyebrow: "Step 4 of 4", title: TL.title, lede: TL.lede, aside: `<h2 class="small-h">How the timelines work</h2><p>${esc(TL.intro)}</p><p>Each timeline compares three paths: act on the first warning, wait, or rely on a backup that falls through.</p>` })}
    <details class="tl-key">
      <summary>${esc(TL.keyTitle)}</summary>
      <ul class="tl-key-list">
        <li><span class="mk warn" aria-hidden="true">◆</span> ${esc(K.warning)}</li>
        <li><span class="tl-day win sample" aria-hidden="true">3</span> ${esc(K.window)}</li>
        <li><span class="mk arrive" aria-hidden="true">▲</span> ${esc(K.arrive)}</li>
        <li><span class="mk late" aria-hidden="true">▲</span> ${esc(K.late)}</li>
        <li><span class="tl-cell short sample" aria-hidden="true"></span> ${esc(K.short)}</li>
        <li><span class="mk due" aria-hidden="true">⚑</span> Deadline</li>
      </ul>
    </details>
    <nav class="jump" aria-label="Threats"><ul>${THREAT_ORDER.map((id, i) => `<li><a href="#/timelines?c=${id}">${i + 1}. ${esc(enPages.threats.cards[id].name)}</a></li>`).join("")}</ul></nav>
    ${THREAT_ORDER.map((id, i) => caseBlock(all.find((x) => x.id === id)!, i)).join("")}
    <div class="research-paths"><a href="#/validation"><span>Evidence 1 · Past warnings</span><strong>Did past warnings come true? →</strong>How often price and river warnings were followed by trouble, and how often they were false alarms.</a><a href="#/action"><span>Evidence 2 · Early action</span><strong>Does acting early help? →</strong>What studies show about the benefit of acting sooner, and what is still unknown.</a></div>
    `;
  return {
    title: TL.title,
    crumbs: [[TL.title]],
    html,
    nav: "timelines",
    mount: (root) => {
      root.querySelectorAll<HTMLInputElement>("[data-arrival]").forEach(input=>{
        const c = all.find(row=>row.id===input.dataset.arrival)!;
        const display = root.querySelector<HTMLElement>("#result-"+c.id)!;
        const link = root.querySelector<HTMLAnchorElement>("#call-"+c.id)!;
        const update = () => {
          const d = input.valueAsNumber;
          const result = runOnce(paramsOf(c),d);
          if(result.kind === "missing") return;
          const remaining = { unmet:result.unmet, days: result.kind==="daily" ? result.missedDays.length : 0 };
          display.textContent = "Day "+d+" · "+resultText(c,remaining);
          link.href = "#/case/"+c.id+"?step=4&late_day="+d;
          input.setAttribute("aria-valuetext",display.textContent);
        };
        input.addEventListener("input",update);
        update();
      });
      if (!target) return;
      const el = root.querySelector<HTMLElement>(`#tl-${CSS.escape(target)}`);
      if (el) requestAnimationFrame(() => el.scrollIntoView());
    },
  };
}
