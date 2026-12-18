/**
 * The guided decision: seven steps for each of the five exercises.
 *
 * Everything shown after step 2 reads from one evidence list filtered by the
 * replay date, so a rewind hides later reports from the observed column, the
 * brief, the print view and the CSV alike. Every result is recalculated from
 * the current inputs on each change.
 */
import { en } from "../lang/en";
import { RELEASE, RELEASE_LABEL, market, scenarios, sourceById, type Scenario } from "../data";
import {
  CHOICES,
  compareChoices,
  firstShortfall,
  isWholeUnit,
  lastConfirmDay,
  parseField,
  type BackupStatus,
  type CaseParams,
  type Choice,
  type ChoiceOutcome,
  type DailyResult,
  type DeadlineResult,
} from "../lib/calc";
import { hiddenCount, replayDates, snapDate, visibleAt } from "../lib/evidence";
import { fmtCad, fmtDate, fmtNum, fmtPct, qty } from "../lib/format";
import { latestChange } from "../lib/prices";
import { toCsv } from "../lib/csv";
import { announce, badge, cite, download, esc, panel, rich, type Status } from "../ui/dom";
import { buildHash, go, replaceParams, type Route } from "../ui/router";
import type { View } from "./types";
import { enLive } from "../lang/en-live";
import { release } from "../data/live";
import { hayTable, indicatorCard, riversTable } from "../ui/cards";
import { LINKED } from "../data/links";

function todayPanel(id: string, title: string, note: string): string {
  const link = LINKED[id];
  if (!link) return "";
  if (!release()) return `<section class="today" aria-label="${esc(title)}"><h3>${esc(title)}</h3><p class="meta">${esc(enLive.case.noToday)}</p></section>`;
  return `<section class="today no-print" aria-labelledby="today-title">
    <h3 id="today-title">${esc(title)}</h3>
    <p class="meta">${esc(note)}</p>
    ${link.hay ? hayTable(link.hay) : ""}
    <div class="ind-grid compact">${link.cards.map((x) => indicatorCard(x, true)).join("")}</div>
    ${link.rivers ? riversTable(link.rivers) : ""}
    <p><a href="#/indicators">${esc(enLive.home.nowMore)} →</a></p>
  </section>`;
}

const D = en.decide;
const STEPS = en.steps.length;
const DAILY_FIELDS = ["days", "stock", "daily_need", "backup", "early_day", "late_day"] as const;
const DEADLINE_FIELDS = ["demand", "regular", "due_day", "backup", "early_day", "late_day"] as const;
type Field = (typeof DAILY_FIELDS)[number] | (typeof DEADLINE_FIELDS)[number];
const DAY_FIELDS: Field[] = ["days", "due_day", "early_day", "late_day"];
const BLANK_OK: Field[] = ["stock", "daily_need", "demand", "regular"];

interface State {
  id: Scenario["id"];
  step: number;
  date: string | null;
  fiction: boolean;
  choice: Choice | null;
  elig: BackupStatus;
  editing: boolean;
  values: Partial<Record<Field, number | null>>;
}

/* Invalid text typed into an input is kept here only, never in the URL. */
const invalid: Partial<Record<Field, string>> = {};
let lastCase: string | null = null;
/** The exercise whose page should still say that earlier selections were cleared. */
let switchedInto: string | null = null;
const memoryNotes: Record<string, string> = {};

function note(id: string): string {
  try {
    return sessionStorage.getItem(`ofl-note-${id}`) ?? "";
  } catch {
    return memoryNotes[id] ?? "";
  }
}
function setNote(id: string, text: string): void {
  try {
    if (text) sessionStorage.setItem(`ofl-note-${id}`, text);
    else sessionStorage.removeItem(`ofl-note-${id}`);
  } catch {
    memoryNotes[id] = text;
  }
}

const fieldsOf = (c: Scenario): readonly Field[] => (c.model === "daily_stock" ? DAILY_FIELDS : DEADLINE_FIELDS);
const defaultOf = (c: Scenario, f: Field): number | null => ((c as unknown as Record<string, number | null>)[f] ?? null);

function readState(c: Scenario, route: Route): State {
  const p = route.params;
  const step = Math.min(STEPS, Math.max(1, Math.trunc(Number(p.get("step"))) || 1));
  const values: State["values"] = {};
  for (const f of fieldsOf(c)) {
    const raw = p.get(f);
    if (raw === null) continue;
    if (raw === "na" && BLANK_OK.includes(f)) values[f] = null;
    else {
      const parsed = parseField(raw, { integer: DAY_FIELDS.includes(f) || isWholeUnit(c.unit), allowBlank: false, max: DAY_FIELDS.includes(f) ? 60 : undefined });
      if (parsed.ok) values[f] = parsed.value;
    }
  }
  const choice = p.get("choice");
  const elig = p.get("elig");
  return {
    id: c.id,
    step,
    date: snapDate(c.evidence, p.get("date")),
    fiction: p.get("fiction") === "1",
    choice: CHOICES.includes(choice as Choice) ? (choice as Choice) : null,
    elig: elig === "unavailable" || elig === "unknown" ? elig : "verified",
    editing: p.get("edit") === "1",
    values,
  };
}

function stateParams(c: Scenario, s: State, override: Partial<State> = {}): Record<string, string | number | null> {
  const st = { ...s, ...override };
  const out: Record<string, string | number | null> = { step: st.step, v: RELEASE };
  const first = replayDates(c.evidence)[0];
  if (st.date && st.date !== first) out.date = st.date;
  if (st.fiction) out.fiction = "1";
  if (st.choice) out.choice = st.choice;
  if (st.elig !== "verified") out.elig = st.elig;
  if (st.editing) out.edit = "1";
  for (const [f, v] of Object.entries(st.values)) {
    if (v === defaultOf(c, f as Field)) continue;
    out[f] = v === null ? "na" : v;
  }
  return out;
}

function params(c: Scenario, s: State): CaseParams {
  const get = (f: Field) => (f in s.values ? (s.values[f] as number | null) : defaultOf(c, f));
  return {
    model: c.model,
    days: get("days") ?? undefined,
    stock: get("stock"),
    daily_need: get("daily_need"),
    demand: get("demand"),
    regular: get("regular"),
    due_day: get("due_day") ?? undefined,
    backup: get("backup") ?? 0,
    early_day: get("early_day") ?? 0,
    late_day: get("late_day") ?? 0,
  } as CaseParams;
}

const hasInvalid = () => Object.keys(invalid).length > 0;
const unitWord = (c: Scenario) => c.unit;
function choiceLabel(c: Scenario, s: State, ch: Choice): string {
  // A changed arrival date does not imply a particular booking delay.
  if (ch === "wait") {
    const p = params(c, s);
    if (p.late_day !== c.late_day || p.early_day !== c.early_day) {
      const service = c.id==="grain" || c.id==="dairy" ? "receiving space" : "delivery";
      return `${p.late_day > p.early_day ? "Wait for" : "Choose"} ${service} on day ${p.late_day}`;
    }
  }
  return en.choiceText[c.id][CHOICES.indexOf(ch)];
}

/* ---------------- shared pieces ---------------- */

function stepper(c: Scenario, s: State): string {
  return `<nav class="stepper" aria-label="${esc(c.title)}">
    <ol>${en.steps
      .map((label, i) => {
        const n = i + 1;
        const href = buildHash(["case", c.id], stateParams(c, s, { step: n }));
        const cur = n === s.step ? ' aria-current="step"' : "";
        const cls = n < s.step ? "done" : n === s.step ? "current" : "";
        return `<li class="${cls}"><a href="${esc(href)}" aria-label="${n} ${esc(label)}"${cur}><span class="n">${n}</span><span class="t">${esc(label)}</span></a></li>`;
      })
      .join("")}</ol></nav>`;
}

function stepNav(c: Scenario, s: State): string {
  const prev = s.step > 1 ? `<a class="btn" href="${esc(buildHash(["case", c.id], stateParams(c, s, { step: s.step - 1 })))}">← ${esc(D.prev)}</a>` : "";
  const next = s.step < STEPS ? `<a class="btn primary" href="${esc(buildHash(["case", c.id], stateParams(c, s, { step: s.step + 1 })))}">${esc(D.next)}: ${esc(en.steps[s.step])} →</a>` : "";
  return `<div class="step-nav no-print">${prev}${next}<button type="button" class="linkish" data-act="restart">${esc(D.restart)}</button><a class="quiet-link" href="#/timelines?c=${c.id}">${esc(D.exit)}</a></div>`;
}

function fictionBanner(_c?: Scenario): string {
  return `<p class="fiction-banner">${badge("assumed")} <strong>${esc(D.fiction)}.</strong> ${esc(D.fictionNote)}</p>`;
}

function evidenceItems(c: Scenario, s: State) {
  return s.date ? visibleAt(c.evidence, s.date) : [];
}

/** Sources that may be listed at this replay date: those behind visible evidence plus undated context sources. */
function visibleSources(c: Scenario, s: State): number[] {
  const dated = new Set(c.evidence.map((e) => e.source_id));
  const shown = new Set(evidenceItems(c, s).map((e) => e.source_id));
  return c.sources.filter((id) => !dated.has(id) || shown.has(id));
}

/* ---------------- step 1 ---------------- */

function step1(c: Scenario, s: State): string {
  const t = en.cases[c.id];
  const cards = scenarios()
    .map((o) => {
      const ot = en.cases[o.id];
      const cur = o.id === c.id;
      return `<li><a class="service-card${cur ? " current" : ""}" href="#/case/${o.id}"${cur ? ' aria-current="true"' : ""}>
        <strong>${esc(ot.service)}</strong><span>${esc(ot.card)}</span></a></li>`;
    })
    .join("");
  return `
    <h2>${esc(en.steps[0])}</h2>
    <p>${esc(D.intro)}</p>
    <ul class="service-cards">${cards}</ul>
    <section class="case-intro" aria-labelledby="ci-title">
      <h3 id="ci-title">${esc(t.card)}</h3>
      <dl class="facts-dl">
        <dt>${esc(D.who)}</dt><dd>${esc(t.who)}</dd>
        <dt>${esc(D.arrive)}</dt><dd>${esc(t.arrive)}</dd>
        <dt>${esc(D.success)}</dt><dd>${esc(t.success)}</dd>
        <dt>${esc(D.setting)}</dt><dd>${esc(t.setting)}</dd>
      </dl>
      ${fictionBanner(c)}
      <p class="cta-row">
        <a class="btn primary" href="${esc(buildHash(["case", c.id], stateParams(c, s, { step: 2 })))}">${esc(D.start)} →</a>
        <a class="btn" href="${esc(buildHash(["case", c.id], stateParams(c, s, { step: 5, fiction: true })))}" data-quick>${esc(D.quick)}</a>
      </p>
      <p class="meta">${esc(D.quickNote)}</p>
    </section>
    ${todayPanel(c.id, enLive.case.todayTitle, enLive.case.todayNote)}`;
}

/* ---------------- step 2 ---------------- */

function evidenceCard(e: Scenario["evidence"][number]): string {
  const src = sourceById(e.source_id);
  return `<li class="ev-card">
    <p class="ev-head">${badge("observed")} <time datetime="${e.available_from}">${esc(fmtDate(e.available_from))}</time> · ${esc(e.geography)}</p>
    <p class="ev-text">${esc(e.observed)} ${cite([e.source_id])}</p>
    <p class="ev-src meta">${src ? esc(`${src.owner}, ${src.title}`) : ""}</p>
    <p class="ev-limit"><strong>${esc(D.cannot)}:</strong> ${esc(e.limit)}</p>
  </li>`;
}

function snapshotTable(): string {
  return panel("market snapshot", () => {
    const m = market();
    const rows = ["tomatoes-otv-on", "peppers-red-on", "carrots-jumbo-on"]
      .map((id) => {
        const ch = latestChange(m.weeks, id);
        if (!ch) return "";
        const label = { "tomatoes-otv-on": "Vine tomato, Canada No. 1, 11 lb carton", "peppers-red-on": "Red pepper, Ontario No. 1, extra large, 11 lb carton", "carrots-jumbo-on": "Jumbo carrot, Canada No. 1, 50 lb carton" }[id];
        return `<tr><th scope="row">${esc(label!)}</th><td>${esc(fmtCad(ch.from.mean))}</td><td>${esc(fmtCad(ch.to.mean))}</td><td>${esc(fmtPct(ch.pct, 1, true))}</td></tr>`;
      })
      .join("");
    return `<section class="snapshot" aria-labelledby="snap-title">
      <h3 id="snap-title">${esc(D.snapshotTitle)} ${badge("calculated")}</h3>
      <p class="meta">${esc(D.snapshotNote)} ${cite([41, 42])}</p>
      <div class="table-wrap"><table>
        <caption class="sr-only">${esc(D.snapshotTitle)}</caption>
        <thead><tr><th scope="col">Ontario-grown item</th><th scope="col">Nov 30–Dec 4, 2026</th><th scope="col">Dec 7–11, 2026</th><th scope="col">Change</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
      <p class="meta"><a href="#/snapshot?s=tomatoes-otv-on">See the daily prices</a></p>
    </section>`;
  });
}

function step2(c: Scenario, s: State): string {
  const stops = replayDates(c.evidence);
  if (!stops.length) {
    return `<h2>${esc(en.steps[1])}</h2>
      <p class="notice">${esc(D.noEvidence)}</p>
      ${
        s.fiction
          ? `<p role="status">${badge("assumed")} ${esc(D.fictionOpened)}</p>${fictionBanner(c)}`
          : `<p><button type="button" class="btn primary" data-act="fiction">${esc(D.openFiction)}</button></p>`
      }`;
  }
  const date = s.date!;
  const i = stops.indexOf(date);
  const items = visibleAt(c.evidence, date);
  const hidden = hiddenCount(c.evidence, date);
  const stopButtons = stops
    .map(
      (d) =>
        `<li><button type="button" class="stop${d === date ? " on" : ""}" data-date="${d}" aria-pressed="${d === date}">${esc(fmtDate(d))}</button></li>`,
    )
    .join("");
  return `
    <h2>${esc(D.knownTitle(fmtDate(date)))}</h2>
    <p>${esc(D.knownIntro)}</p>
    <div class="replay" role="group" aria-label="${esc(D.replayLabel)}">
      <button type="button" class="btn" data-shift="-1" ${i <= 0 ? "disabled" : ""}>← ${esc(D.earlier)}</button>
      <ol class="stops">${stopButtons}</ol>
      <button type="button" class="btn" data-shift="1" ${i >= stops.length - 1 ? "disabled" : ""}>${esc(D.later)} →</button>
    </div>
    <ul class="evidence-list">${items.map(evidenceCard).join("")}</ul>
    <p class="meta hidden-count">${esc(hidden ? D.hidden(hidden) : D.none)}</p>
    ${c.id === "produce" ? snapshotTable() : ""}
    <p class="clock-note">${esc(D.clockNote)}</p>`;
}

/* ---------------- step 3 ---------------- */

function inputRow(c: Scenario, s: State, f: Field): string {
  const [label, help] = en.fields[f];
  const isDay = DAY_FIELDS.includes(f);
  const unit = isDay ? "whole days" : unitWord(c);
  const value = f in s.values ? s.values[f] : defaultOf(c, f);
  const shown = invalid[f] ?? (value === null || value === undefined ? "" : String(value));
  const err = invalid[f] !== undefined ? fieldError(c, f, invalid[f]!) : "";
  if (!s.editing) {
    const text = value === null || value === undefined ? "" : f === "days" ? qty(value, "days") : isDay ? `day ${value}` : qty(value, unit);
    return `<tr><th scope="row">${esc(label)}</th><td colspan="2">${value === null || value === undefined ? `${badge("unknown")}` : esc(text)}</td></tr>`;
  }
  const id = `in-${f}`;
  return `<tr><th scope="row"><label for="${id}">${esc(label)}</label></th>
    <td class="num"><input id="${id}" data-field="${f}" inputmode="decimal" value="${esc(shown)}" aria-describedby="${id}-h"${err ? ` aria-invalid="true"` : ""} autocomplete="off" size="7">
    ${err ? `<span class="field-error" id="${id}-e" role="alert">${esc(err)}</span>` : ""}</td>
    <td><span id="${id}-h" class="meta">${esc(unit)}. ${esc(help)}</span></td></tr>`;
}

function fieldError(c: Scenario, f: Field, raw: string): string {
  const r = parseField(raw, rule(c, f));
  return r.ok ? "" : en.errors.field[r.error];
}

function rule(c: Scenario, f: Field) {
  const isDay = DAY_FIELDS.includes(f);
  return { integer: isDay || isWholeUnit(c.unit), allowBlank: BLANK_OK.includes(f), max: isDay ? 60 : undefined };
}

function derivedBlock(c: Scenario, s: State): string {
  if (hasInvalid()) return `<p class="notice">${esc(en.fixInput)}</p>`;
  const p = params(c, s);
  const rows: [string, string][] = [];
  if (c.model === "daily_stock") {
    const stock = p.stock;
    const need = p.daily_need;
    rows.push([D.coverDays, stock === null || need === null ? en.labels.unknown : need === 0 ? "not defined (no daily need)" : `${fmtNum(stock! / need!)} (${fmtNum(stock)} ÷ ${fmtNum(need)})`]);
    const fs = stock === null || need === null ? undefined : firstShortfall(p);
    rows.push([D.firstShort, fs === undefined ? en.labels.unknown : fs === null ? D.firstShortNever : D.day(fs)]);
    rows.push([D.leadTime, D.days(p.early_day)]);
    const lc = fs === undefined || fs === null ? null : lastConfirmDay(p);
    rows.push([D.lastConfirm, fs === undefined ? en.labels.unknown : lc === null ? "—" : lc < 0 ? D.lastConfirmPast : D.day(lc)]);
  } else {
    const demand = p.demand;
    const regular = p.regular;
    rows.push([D.deadline, D.day(p.due_day ?? 0)]);
    rows.push([
      D.committed,
      demand === null || regular === null ? en.labels.unknown : demand === 0 ? "not defined (no demand)" : `${fmtNum(Math.min(regular!, demand!))} of ${fmtNum(demand)} ${c.unit} (${fmtPct((100 * Math.min(regular!, demand!)) / demand!)})`,
    ]);
    rows.push([D.gapNoBackup, demand === null || regular === null ? en.labels.unknown : `${fmtNum(Math.max(0, demand! - regular!))} ${c.unit}`]);
  }
  rows.push(["Backup", D.backupLine(`${fmtNum(p.backup)} ${c.unit}`, p.early_day, p.late_day)]);
  return `<dl class="derived">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${badge("calculated")} ${esc(v)}</dd>`).join("")}</dl>`;
}

function eligSwitch(c: Scenario, s: State, idp: string): string {
  return `<fieldset class="elig">
    <legend>${esc(D.eligibility)}</legend>
    <p class="meta">If not: ${esc(c.constraint)}</p>
    ${(["verified", "unavailable", "unknown"] as BackupStatus[])
      .map((k) => {
        const [label, help] = D.elig[k];
        return `<label class="radio"><input type="radio" name="${idp}-elig" value="${k}" data-elig ${s.elig === k ? "checked" : ""}> <span><strong>${esc(label)}</strong> <span class="meta">${esc(help)}</span></span></label>`;
      })
      .join("")}
  </fieldset>`;
}

function checksBlock(c: Scenario, s: State): string {
  const t = en.cases[c.id];
  const statusFor = (i: number): [Status, string] => {
    if (i === 3) {
      const st: Status = s.elig === "verified" ? "assumed" : s.elig === "unavailable" ? "assumed" : "unknown";
      const txt = s.elig === "verified" ? "In this example, the backup is treated as separate from what failed." : s.elig === "unavailable" ? `The backup shares the weak point: ${c.constraint}` : "Not confirmed yet. Results show a range.";
      return [st, txt];
    }
    if (i === 1) return ["calculated", c.model === "daily_stock" ? "Compared with the first short day below." : "Compared with the delivery deadline below."];
    const [st, txt] = t.checks[i === 0 ? 0 : 2];
    return [st as Status, txt];
  };
  return `<section class="checks" aria-labelledby="checks-title">
    <h3 id="checks-title">${esc(D.checksTitle)}</h3>
    <ol>${D.checks
      .map(([q, d], i) => {
        const [st, txt] = statusFor(i);
        return `<li><p><strong>${esc(q)}</strong> <span class="meta">${esc(d)}</span></p><p>${badge(st)} ${rich(txt)}</p></li>`;
      })
      .join("")}</ol>
  </section>`;
}

function ladderBlock(c: Scenario): string {
  const t = en.cases[c.id];
  return `<section class="ladder-box" aria-labelledby="ladder-title">
    <h3 id="ladder-title">${esc(D.ladderTitle)} <span class="meta">(${rich("{{term:lines}}")})</span></h3>
    <ol class="ladder small">${t.ladder
      .map(([st, txt], i) => `<li><span class="ladder-n" aria-hidden="true">${i + 1}</span><strong>${esc(D.ladderNames[i])}</strong><span>${badge(st as Status)} ${rich(txt)}</span></li>`)
      .join("")}</ol>
  </section>`;
}

function step3(c: Scenario, s: State): string {
  const items = evidenceItems(c, s);
  const observed = items.length
    ? `<ul class="plain">${items.map((e) => `<li>${badge("observed")} <time datetime="${e.available_from}">${esc(fmtDate(e.available_from))}</time>: ${esc(e.observed)} ${cite([e.source_id])}</li>`).join("")}</ul>`
    : `<p class="meta">${esc(D.observedNone)}</p>`;
  const forage = c.id === "forage";
  return `
    <h2>${esc(D.verifyTitle)}</h2>
    <p>${esc(D.verifyIntro)}</p>
    ${fictionBanner(c)}
    <div class="verify-grid">
      <section class="col observed-col" aria-labelledby="obs-title">
        <h3 id="obs-title">${esc(s.date ? D.observedCol(fmtDate(s.date)) : D.observedCol("—"))}</h3>
        ${observed}
      </section>
      <section class="col assumed-col" aria-labelledby="ass-title">
        <h3 id="ass-title">${badge("assumed")} ${esc(D.assumedCol)}</h3>
        <div class="table-wrap"><table class="inputs"><tbody>${fieldsOf(c).map((f) => inputRow(c, s, f)).join("")}</tbody></table></div>
        <p class="no-print">
          <button type="button" class="btn" data-act="edit">${esc(s.editing ? D.doneEditing : D.editOne)}</button>
          <button type="button" class="linkish" data-act="restore">${esc(D.restore)}</button>
        </p>
      </section>
      <section class="col derived-col" aria-labelledby="der-title">
        <h3 id="der-title">${esc(D.derivedCol)}</h3>
        <div data-region="derived">${derivedBlock(c, s)}</div>
      </section>
    </div>
    ${forage ? `<section class="water" aria-labelledby="water-title"><h3 id="water-title">${badge("unknown")} ${esc(D.waterTitle)}</h3><p>${esc(D.water)}</p></section>` : ""}
    ${checksBlock(c, s)}
    ${eligSwitch(c, s, "v")}
    ${ladderBlock(c)}
    ${
      forage
        ? `<section class="contrast" aria-labelledby="contrast-title"><h3 id="contrast-title">${esc(D.contrastTitle)} <span class="tag">${esc(D.contrastTag)}</span></h3>
           <div class="two-col">${D.contrast.map(([h, p]) => `<div class="contrast-card"><h4>${esc(h)}</h4><p>${esc(p)}</p></div>`).join("")}</div>
           <p>${esc(D.contrastClose)}</p></section>`
        : ""
    }`;
}

/* ---------------- step 4 ---------------- */

function timingLine(c: Scenario, s: State): string {
  if (hasInvalid()) return "";
  const p = params(c, s);
  if (c.model === "daily_stock") {
    const fs = p.stock === null || p.daily_need === null ? undefined : firstShortfall(p);
    const first = fs === undefined ? "The stock is unknown, so we cannot work out when it runs short." : fs === null ? "The stock lasts the whole example without a delivery." : `With no delivery, supply first runs short on day ${fs}.`;
    return `${first} A load secured now arrives on day ${p.early_day}. The alternative arrival is day ${p.late_day}.`;
  }
  return `The order is due by day ${p.due_day}. The backup arrives on day ${p.early_day} if ordered now. The alternative arrival is day ${p.late_day}.`;
}

function step4(c: Scenario, s: State): string {
  return `
    <h2>${esc(D.callTitle)}</h2>
    <p>${esc(D.callIntro)}</p>
    <p class="question-line"><strong>${esc(en.cases[c.id].card)}</strong></p>
    <p>${badge("calculated")} ${esc(timingLine(c, s))}</p>
    <fieldset class="choices">
      <legend>${esc(D.callTitle)}</legend>
      ${CHOICES.map(
        (ch) =>
          `<label class="choice-card${s.choice === ch ? " on" : ""}"><input type="radio" name="choice" value="${ch}" data-choice ${s.choice === ch ? "checked" : ""}><span>${esc(choiceLabel(c, s, ch))}</span></label>`,
      ).join("")}
    </fieldset>
    <label class="reason" for="reason">${esc(D.reasonLabel)}</label>
    <textarea id="reason" rows="3" data-note aria-describedby="reason-help">${esc(note(c.id))}</textarea>
    <p id="reason-help" class="meta">${esc(D.reasonNote)}</p>
    <p class="notice">${esc(D.judge)}</p>
    <p class="meta"><a href="#/evidence?panel=hold">${esc(D.holdLink)}</a></p>`;
}

/* ---------------- step 5 ---------------- */

function unmetText(c: Scenario, o: ChoiceOutcome): string {
  const u = en.cases[c.id].unitShort;
  if (o.result.kind === "missing") return "—";
  if (o.range && o.range[0] !== o.range[1]) return `between ${fmtNum(o.range[0])} and ${fmtNum(o.range[1])} ${u}`;
  return qty(o.result.unmet, u);
}

function missingText(o: ChoiceOutcome): string | null {
  if (o.result.kind !== "missing") return null;
  const names = o.result.missing.map((m) => D.missingField[m] ?? m).join(" and ");
  return D.missing(names);
}

function outcomesTable(c: Scenario, s: State, outs: ChoiceOutcome[]): string {
  const daily = c.model === "daily_stock";
  const head = daily
    ? `<th scope="col">${esc(D.colUnmet)}</th><th scope="col">${esc(D.colMissed)}</th><th scope="col">${esc(D.colEnd)}</th>`
    : `<th scope="col">${esc(D.colUnmet)}</th><th scope="col">${esc(D.colService)}</th>`;
  const routineUnmet = outs[0].result.kind === "missing" ? null : outs[0].result.unmet;
  const rows = outs
    .map((o) => {
      const mine = s.choice === o.choice;
      const label = `${esc(choiceLabel(c, s, o.choice))}${mine ? ` <span class="tag">${esc(D.chosen)}</span>` : ""}`;
      if (o.result.kind === "missing") return `<tr><th scope="row">${label}</th><td colspan="${daily ? 3 : 2}">${badge("unknown")} ${esc(missingText(o)!)}</td></tr>`;
      if (daily) {
        const r = o.result as DailyResult;
        const missed = r.missedDays.length ? r.missedDays.join(", ") : "none";
        const end = o.range && o.range[0] !== o.range[1] ? "depends on eligibility" : qty(r.endStock, en.cases[c.id].unitShort);
        return `<tr${mine ? ' class="mine"' : ""}><th scope="row">${label}</th><td>${esc(unmetText(c, o))}</td><td>${esc(o.range && o.range[0] !== o.range[1] ? "range" : missed)}</td><td>${esc(end)}</td></tr>`;
      }
      const r = o.result as DeadlineResult;
      const svc = r.servicePct === null ? D.noDemand : o.range && o.range[0] !== o.range[1] ? "range" : fmtPct(r.servicePct);
      return `<tr${mine ? ' class="mine"' : ""}><th scope="row">${label}</th><td>${esc(unmetText(c, o))}</td><td>${esc(svc)}</td></tr>`;
    })
    .join("");
  return `<div class="table-wrap"><table class="outcomes">
    <caption>${esc(D.outcomeTitle)}: ${esc(c.unit)} · ${esc(D.elig[s.elig][0])} ${badge("calculated")}</caption>
    <thead><tr><th scope="col">${esc(D.colChoice)}</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>
    ${s.elig === "unknown" ? `<p class="meta">${badge("unknown")} ${esc(D.rangeNote)}</p>` : ""}
    ${routineUnmet !== null && s.elig === "unavailable" ? `<p class="meta">${esc(`With the backup removed, every choice leaves ${fmtNum(routineUnmet)} ${c.unit} unmet.`)}</p>` : ""}`;
}

function dailyStrip(c: Scenario, s: State, outs: ChoiceOutcome[]): string {
  const first = outs.find((o) => o.result.kind === "daily");
  if (!first) return "";
  const days = (first.result as DailyResult).ledger.length;
  const header = Array.from({ length: days }, (_, d) => `<th scope="col">${d}</th>`).join("");
  const rows = outs
    .map((o) => {
      if (o.result.kind !== "daily") return "";
      const cells = o.result.ledger
        .map((r) => {
          const state = r.unmet === 0 ? "met" : r.served === 0 ? "missed" : "partial";
          const word = state === "met" ? D.stripLegend.met : state === "missed" ? D.stripLegend.missed : D.stripLegend.partial;
          const arr = r.arrival > 0 ? `<span class="arr" aria-hidden="true">▼</span>` : "";
          const text = `Day ${r.day}: ${word}${r.arrival > 0 ? `, ${D.stripLegend.arrival.toLowerCase()} (${fmtNum(r.arrival)})` : ""}, ${fmtNum(r.closing)} left`;
          return `<td class="cell ${state}" title="${esc(text)}">${arr}<span class="sr-only">${esc(text)}</span><span class="left" aria-hidden="true">${fmtNum(r.closing)}</span></td>`;
        })
        .join("");
      return `<tr><th scope="row">${esc(choiceLabel(c, s, o.choice))}</th>${cells}</tr>`;
    })
    .join("");
  return `<figure class="strip-fig">
    <figcaption><strong>${esc(D.stripTitle)}</strong>. Each box is one day; the number is the stock left at the end of that day, in ${esc(c.unit)}. Day 0 is the day of the first warning.</figcaption>
    <div class="table-wrap"><table class="strip"><thead><tr><th scope="col">Choice / day</th>${header}</tr></thead><tbody>${rows}</tbody></table></div>
    <ul class="legend small">
      <li><span class="sw met" aria-hidden="true"></span> ${esc(D.stripLegend.met)}</li>
      <li><span class="sw partial" aria-hidden="true"></span> ${esc(D.stripLegend.partial)}</li>
      <li><span class="sw missed" aria-hidden="true"></span> ${esc(D.stripLegend.missed)}</li>
      <li><span aria-hidden="true">▼</span> ${esc(D.stripLegend.arrival)}</li>
    </ul>
  </figure>`;
}

function deadlineBars(c: Scenario, s: State, outs: ChoiceOutcome[]): string {
  const p = params(c, s);
  const bars = outs
    .map((o) => {
      if (o.result.kind !== "deadline") return "";
      const r = o.result;
      if (r.demand === 0) return `<div class="bar-row"><span class="bar-label">${esc(choiceLabel(c, s, o.choice))}</span><span>${esc(D.noDemand)}</span></div>`;
      const pct = (x: number) => `${(100 * x) / r.demand}%`;
      const gap = r.demand - r.credited;
      const arrival = o.choice === "routine" || s.elig === "unavailable" ? null : o.choice === "early" ? p.early_day : p.late_day;
      const note = arrival === null ? "No backup counted." : `Backup ${r.backupOnTime ? "arrives" : "would arrive"} on day ${arrival}, ${r.backupOnTime ? "on time" : `after the day ${p.due_day} deadline`}.`;
      return `<div class="bar-row">
        <span class="bar-label">${esc(choiceLabel(c, s, o.choice))}</span>
        <span class="bar" role="img" aria-label="${esc(`${fmtNum(r.regularCredited)} regular, ${fmtNum(r.backupCredited)} backup on time, ${fmtNum(gap)} uncovered, of ${fmtNum(r.demand)} ${c.unit}`)}">
          <span class="seg regular" style="width:${pct(r.regularCredited)}"></span><span class="seg backup" style="width:${pct(r.backupCredited)}"></span><span class="seg gap" style="width:${pct(gap)}"></span>
        </span>
        <span class="bar-note">${esc(note)}${s.elig === "unknown" && o.choice !== "routine" ? " If the backup is not independent, the uncovered amount is the routine result." : ""}</span>
      </div>`;
    })
    .join("");
  return `<figure class="bars-fig"><figcaption><strong>Share of ${esc(c.unit)} covered by the day ${p.due_day} deadline</strong></figcaption>${bars}
    <ul class="legend small">
      <li><span class="sw regular" aria-hidden="true"></span> ${esc(D.barLegend.regular)}</li>
      <li><span class="sw backup" aria-hidden="true"></span> ${esc(D.barLegend.backup)}</li>
      <li><span class="sw gap" aria-hidden="true"></span> ${esc(D.barLegend.gap)}</li>
    </ul></figure>`;
}

function summarySentence(c: Scenario, s: State, outs: ChoiceOutcome[]): string {
  return outs
    .map((o) => {
      const m = missingText(o);
      return `${choiceLabel(c, s, o.choice)}: ${m ?? `${unmetText(c, o)} unmet`}.`;
    })
    .join(" ") + (s.elig === "unavailable" ? " The backup is removed because it shares the failed constraint." : "");
}

function resultsRegion(c: Scenario, s: State): string {
  if (hasInvalid()) return `<p class="notice">${esc(en.fixInput)}</p>`;
  const outs = compareChoices(params(c, s), s.elig);
  const p = params(c, s);
  const zeroDemand = c.model === "deadline" && p.demand === 0;
  return `${outcomesTable(c, s, outs)}
    ${zeroDemand ? `<p class="notice">${esc(D.noDemand)}</p>` : ""}
    ${c.model === "daily_stock" ? dailyStrip(c, s, outs) : deadlineBars(c, s, outs)}
    <p class="text-alt"><strong>In words:</strong> ${esc(summarySentence(c, s, outs))}</p>`;
}

function step5(c: Scenario, s: State): string {
  const t = en.cases[c.id];
  return `
    <h2>${esc(D.outcomeTitle)}</h2>
    <p>${esc(D.outcomeIntro)} ${s.choice ? `${esc(D.chosen)}: <strong>${esc(choiceLabel(c, s, s.choice))}</strong>.` : esc(D.noChoice)}</p>
    <div data-region="results">${resultsRegion(c, s)}</div>
    <section class="switch-box" aria-labelledby="sw-title">
      <h3 id="sw-title">${esc(D.sharedTitle)}</h3>
      <p class="meta">${esc(D.sharedNote)}</p>
      ${eligSwitch(c, s, "o")}
    </section>
    ${fictionBanner(c)}
    ${c.id === "forage" ? `<p>${badge("unknown")} <strong>${esc(D.waterTitle)}.</strong> ${esc(D.water)}</p>` : ""}
    <section aria-labelledby="outside-title"><h3 id="outside-title">${esc(D.outsideTitle)}</h3>
      <ul class="plain">${t.outside.map((x) => `<li>${badge("unknown")} ${esc(x)}</li>`).join("")}<li>${badge("unknown")} ${esc(c.limit)}</li></ul></section>`;
}

/* ---------------- step 6 ---------------- */

function step6(c: Scenario): string {
  const t = en.cases[c.id];
  return `
    <h2>${esc(D.changeTitle)}</h2>
    <p>${esc(D.changeIntro)}</p>
    <dl class="change-dl">
      <dt>${esc(D.mechanism)}</dt><dd>${esc(t.mechanism)}</dd>
      <dt>${esc(D.investment)}</dt><dd>${esc(t.investment)}</dd>
      <dt>${esc(D.gains)}</dt><dd>${esc(t.gains)}</dd>
      <dt>${esc(D.loses)}</dt><dd>${esc(t.loses)}</dd>
    </dl>
    <p><a class="btn" href="${esc(buildHash(["change"], { k: t.pattern, from: c.id }))}">${esc(D.toChange)} →</a></p>
    <p class="notice authority">${esc(D.authority)}</p>
    ${todayPanel(c.id, enLive.case.watchTitle, enLive.case.watchNote)}`;
}

/* ---------------- step 7 ---------------- */

function brief(c: Scenario, s: State): string {
  const t = en.cases[c.id];
  const items = evidenceItems(c, s);
  const p = params(c, s);
  const outs = hasInvalid() ? [] : compareChoices(p, s.elig);
  const assumptions = fieldsOf(c)
    .map((f) => {
      const v = f in s.values ? s.values[f] : defaultOf(c, f);
      const shown = v === null || v === undefined ? "unknown" : f === "days" ? qty(v, "days") : DAY_FIELDS.includes(f) ? `day ${v}` : qty(v, c.unit);
      return `<li>${esc(en.fields[f][0])}: ${esc(shown)}</li>`;
    })
    .join("");
  const reason = note(c.id);
  const unknowns = [
    ...t.checks.filter(([st]) => st === "unknown").map(([, x]) => x),
    ...(s.elig !== "verified" ? [`Backup: ${D.elig[s.elig][0].toLowerCase()}.`] : []),
    ...(c.id === "forage" ? [D.water] : []),
    c.limit,
  ];
  return `<article class="brief" aria-labelledby="brief-title">
    <header>
      <p class="brief-tag">${esc(D.briefTag)}</p>
      <h2 id="brief-title">${esc(D.briefTitle)}: ${esc(c.title)}</h2>
      <p class="meta">${esc(en.lab.full)} · ${esc(D.version(RELEASE_LABEL))} · ${esc(D.briefCutoff)}: ${esc(s.date ? fmtDate(s.date) : "no dated reports (invented example)")}</p>
    </header>
    <dl class="brief-dl">
      <dt>${esc(D.briefQuestion)}</dt><dd>${esc(en.cases[c.id].card)}</dd>
      <dt>${esc(D.briefRole)}</dt><dd>${esc(t.who)}</dd>
      <dt>${esc(D.setting)}</dt><dd>${esc(t.setting)}</dd>
    </dl>
    <h3>${badge("observed")} ${esc(D.briefRecorded)}</h3>
    ${items.length ? `<ul>${items.map((e) => `<li>${esc(fmtDate(e.available_from))}, ${esc(e.geography)}: ${esc(e.observed)} [${e.source_id}] <em>Limit:</em> ${esc(e.limit)}</li>`).join("")}</ul>` : `<p>${esc(D.observedNone)}</p>`}
    <div class="assumption-block">
      <h3>${badge("assumed")} ${esc(D.briefAssumptions)}</h3>
      <ul>${assumptions}<li>Backup: ${esc(D.elig[s.elig][0])}</li></ul>
    </div>
    <h3>${badge("calculated")} ${esc(D.briefAlternatives)} (${esc(c.unit)})</h3>
    ${
      outs.length
        ? `<table class="brief-table"><thead><tr><th scope="col">${esc(D.colChoice)}</th><th scope="col">${esc(D.colUnmet)}</th></tr></thead><tbody>${outs
            .map((o) => `<tr${s.choice === o.choice ? ' class="mine"' : ""}><th scope="row">${esc(choiceLabel(c, s, o.choice))}${s.choice === o.choice ? ` (${esc(D.chosen.toLowerCase())})` : ""}</th><td>${esc(missingText(o) ?? unmetText(c, o))}</td></tr>`)
            .join("")}</tbody></table>`
        : `<p>${esc(en.fixInput)}</p>`
    }
    <h3>${badge("unknown")} ${esc(D.briefUncertainty)}</h3>
    <ul>${unknowns.map((u) => `<li>${rich(u)}</li>`).join("")}</ul>
    <dl class="brief-dl">
      <dt>${esc(D.briefNext)}</dt><dd>${esc(c.verify)}</dd>
      <dt>${esc(D.briefStructural)}</dt><dd>${esc(c.structural)}</dd>
      ${reason ? `<dt>${esc(D.briefReason)}</dt><dd>${esc(reason)}</dd>` : ""}
    </dl>
    <p class="meta">${esc(D.authority)}</p>
    <h3>${esc(D.briefSources)}</h3>
    <ol class="brief-sources">${visibleSources(c, s)
      .map((id) => {
        const src = sourceById(id)!;
        return `<li value="${id}">${esc(src.owner)}. <a href="${esc(src.url)}" rel="noopener noreferrer">${esc(src.title)}</a>. <span class="print-url">${esc(src.url)}</span></li>`;
      })
      .join("")}</ol>
  </article>`;
}

function step7(c: Scenario, s: State): string {
  return `
    <h2 class="no-print">${esc(en.steps[6])}</h2>
    <p class="no-print cta-row">
      <button type="button" class="btn primary" data-act="print">${esc(D.printBrief)}</button>
      <button type="button" class="btn" data-act="csv">${esc(D.downloadCsv)}</button>
      ${c.model === "daily_stock" ? `<button type="button" class="btn" data-act="ledger">${esc(D.downloadLedger)}</button>` : ""}
    </p>
    <p class="meta no-print">${esc(en.downloads.note)}</p>
    ${brief(c, s)}`;
}

/* ---------------- CSV ---------------- */

function comparisonCsv(c: Scenario, s: State): string {
  const outs = compareChoices(params(c, s), s.elig);
  return toCsv(
    ["release", "evidence_cutoff", "case_id", "choice", "choice_label", "selected", "backup_status", "unit", "unmet_low", "unmet_high", "missed_days", "end_stock", "served_on_time_pct", "status"],
    outs.map((o) => {
      const r = o.result;
      const missing = r.kind === "missing";
      return [
        RELEASE,
        s.date ?? "",
        c.id,
        o.choice,
        choiceLabel(c, s, o.choice),
        s.choice === o.choice ? "yes" : "no",
        s.elig,
        c.unit,
        missing || !o.range ? "" : o.range[0],
        missing || !o.range ? "" : o.range[1],
        r.kind === "daily" ? r.missedDays.join(" ") : "",
        r.kind === "daily" ? r.endStock : "",
        r.kind === "deadline" && r.servicePct !== null ? r.servicePct.toFixed(1) : "",
        missing ? `unknown: ${r.missing.join(" ")}` : "calculated from invented inputs",
      ];
    }),
  );
}

function ledgerCsv(c: Scenario, s: State): string {
  const outs = compareChoices(params(c, s), s.elig === "unknown" ? "verified" : s.elig);
  const rows: (string | number)[][] = [];
  for (const o of outs) if (o.result.kind === "daily") for (const r of o.result.ledger) rows.push([c.id, o.choice, r.day, r.opening, r.arrival, r.demand, r.served, r.unmet, r.closing]);
  return toCsv(["case_id", "choice", "day", "opening", "arrival", "demand", "served", "unmet", "closing"], rows);
}

/* ---------------- view ---------------- */

export function caseView(route: Route): View {
  const id = route.path[1] || "forage";
  const c = scenarios().find((x) => x.id === id);
  if (!c) return { title: en.decide.title, crumbs: [[en.decide.title]], html: `<h1 id="page-title" tabindex="-1">${esc(en.decide.title)}</h1><p>${esc(en.errors.notFound)}</p>`, nav: "timelines" };

  // Keep the notice on re-renders of the same page; drop it once the reader moves to another step.
  const stepKey = `${c.id}:${route.params.get("step") ?? "1"}`;
  if (lastCase !== null && lastCase !== c.id) switchedInto = stepKey;
  else if (switchedInto !== stepKey) switchedInto = null;
  const switched = switchedInto === stepKey;
  if (lastCase !== c.id) for (const k of Object.keys(invalid)) delete invalid[k as Field];
  lastCase = c.id;
  const s = readState(c, route);
  const t = en.cases[c.id];

  const bodies = [step1, step2, step3, step4, step5, step6, step7];
  const html = `
    <header class="case-head">
      <p class="eyebrow">${esc(en.decide.title)} · ${esc(D.stepOf(s.step, STEPS))}</p>
      <h1 id="page-title" tabindex="-1">${esc(t.service)}</h1>
      ${switched ? `<p class="notice" role="status">${esc(D.switched)}</p>` : ""}
    </header>
    ${stepper(c, s)}
    <div class="step-body" data-step="${s.step}">${panel("decision", () => bodies[s.step - 1](c, s))}</div>
    ${stepNav(c, s)}
    ${[5,6].includes(s.step)?`<aside class="evidence-check"><strong>What could we verify?</strong> These outcomes use assumed stocks and delivery times. <a href="#/action">Compare them with observed evidence →</a> <a href="#/validation?signal=${c.id==="produce"?"quotes":"groceries"}">Review historical price warnings →</a></aside>`:""}`;

  const update = (patch: Partial<State>, rerender = true) => {
    const next = { ...s, ...patch, values: { ...s.values, ...(patch.values ?? {}) } };
    Object.assign(s, next);
    replaceParams(["case", c.id], stateParams(c, s));
    if (rerender) window.dispatchEvent(new CustomEvent("ofl:rerender"));
  };

  return {
    title: `${t.service} · ${en.decide.title}`,
    crumbs: [[en.decide.title, "#/case/forage"], [t.service, `#/case/${c.id}`], [D.stepOf(s.step, STEPS)]],
    html,
    nav: "timelines",
    reset: () => {
      setNote(c.id, "");
      for (const k of Object.keys(invalid)) delete invalid[k as Field];
      go(["case", c.id]);
    },
    mount: (root) => {
      root.addEventListener("click", (e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act],[data-date],[data-shift]");
        if (!el) return;
        const stops = replayDates(c.evidence);
        if (el.dataset.date) {
          go(["case", c.id], stateParams(c, s, { date: el.dataset.date }));
          announce(D.knownTitle(fmtDate(el.dataset.date)));
        } else if (el.dataset.shift) {
          const i = stops.indexOf(s.date ?? "") + Number(el.dataset.shift);
          if (i >= 0 && i < stops.length) {
            go(["case", c.id], stateParams(c, s, { date: stops[i] }));
            announce(D.knownTitle(fmtDate(stops[i])));
          }
        } else if (el.dataset.act === "restart") {
          setNote(c.id, "");
          for (const k of Object.keys(invalid)) delete invalid[k as Field];
          go(["case", c.id]);
          announce(D.restarted);
        } else if (el.dataset.act === "fiction") {
          go(["case", c.id], stateParams(c, s, { fiction: true }));
          announce(D.fictionOpened);
        } else if (el.dataset.act === "edit") {
          update({ editing: !s.editing });
        } else if (el.dataset.act === "restore") {
          for (const k of Object.keys(invalid)) delete invalid[k as Field];
          s.values = {};
          update({ values: {} });
          announce(D.restore);
        } else if (el.dataset.act === "print") {
          window.print();
        } else if (el.dataset.act === "csv") {
          download(`ontario-lab-${c.id}-comparison-${RELEASE}.csv`, comparisonCsv(c, s));
        } else if (el.dataset.act === "ledger") {
          download(`ontario-lab-${c.id}-daily-ledger-${RELEASE}.csv`, ledgerCsv(c, s));
        }
      });

      root.addEventListener("change", (e) => {
        const el = e.target as HTMLInputElement;
        if (el.matches("[data-elig]")) {
          update({ elig: el.value as BackupStatus });
          const outs = hasInvalid() ? null : compareChoices(params(c, s), s.elig);
          if (outs) announce(D.announce(summarySentence(c, s, outs)));
        } else if (el.matches("[data-choice]")) {
          update({ choice: el.value as Choice });
          announce(`${D.chosen}: ${choiceLabel(c, s, el.value as Choice)}`);
        }
      });

      root.addEventListener("input", (e) => {
        const el = e.target as HTMLInputElement | HTMLTextAreaElement;
        if (el.matches("[data-note]")) {
          setNote(c.id, el.value);
          return;
        }
        const f = (el as HTMLInputElement).dataset.field as Field | undefined;
        if (!f) return;
        const r = parseField(el.value, rule(c, f));
        const errId = `${el.id}-e`;
        root.querySelector(`#${errId}`)?.remove();
        if (!r.ok) {
          invalid[f] = el.value;
          el.setAttribute("aria-invalid", "true");
          el.insertAdjacentHTML("afterend", `<span class="field-error" id="${errId}" role="alert">${esc(en.errors.field[r.error])}</span>`);
        } else {
          delete invalid[f];
          el.removeAttribute("aria-invalid");
          s.values = { ...s.values, [f]: r.value };
          replaceParams(["case", c.id], stateParams(c, s));
        }
        const region = root.querySelector('[data-region="derived"]');
        if (region) region.innerHTML = derivedBlock(c, s);
      });
    },
  };
}
