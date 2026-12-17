import { en } from "../lang/en";
import { esc, rich } from "../ui/dom";
import type { View } from "./types";

const P = en.partnership;

const table = (cols: string[], rows: string[][], caption?: string) => `<div class="table-wrap"><table>
  ${caption ? `<caption class="sr-only">${esc(caption)}</caption>` : ""}
  <thead><tr>${cols.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
  <tbody>${rows.map((r) => `<tr><th scope="row">${esc(r[0])}</th>${r.slice(1).map((c) => `<td>${rich(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

export function partnershipView(): View {
  const html = `
    <h1 id="page-title" tabindex="-1">${esc(P.title)}</h1>
    <p class="lede">${esc(P.intro)}</p>

    <section class="callout" aria-labelledby="ask-title">
      <h2 id="ask-title">${esc(P.askTitle)}</h2>
      <p>${esc(P.ask)}</p>
    </section>

    <section aria-labelledby="rq-title">
      <h2 id="rq-title">${esc(P.rqTitle)}</h2>
      <p class="big">${esc(P.rq)}</p>
      <ol class="objectives">${P.objectives.map((o) => `<li>${esc(o)}</li>`).join("")}</ol>
      <p class="notice">${esc(P.rqLimit)}</p>
    </section>

    <section aria-labelledby="side-title">
      <h2 id="side-title">${esc(P.sideTitle)}</h2>
      <div class="side-by-side">${table([P.colFunction, P.colNow, P.colAdd], P.side, P.sideTitle)}</div>
      <p>${rich(P.policyFit)}</p>
    </section>

    <section aria-labelledby="others-title">
      <h2 id="others-title">${esc(P.othersTitle)}</h2>
      ${table([P.colWho, P.colExists, P.colRole], P.others, P.othersTitle)}
      <h3>${esc(P.cannotTitle)}</h3>
      <p>${rich(P.cannot)}</p>
    </section>

    <section aria-labelledby="plan-title">
      <h2 id="plan-title">${esc(P.planTitle)}</h2>
      ${table([P.colPhase, P.colWork, P.colGo], P.plan, P.planTitle)}
    </section>

    <section aria-labelledby="meet-title">
      <h2 id="meet-title">${esc(P.meetingTitle)}</h2>
      <ol>${P.meeting.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>
      <h3>${esc(P.gapsTitle)}</h3>
      ${table([P.colHyp, P.colAsk, P.colChange], P.gaps, P.gapsTitle)}
      <figure class="opening"><figcaption>${esc(P.openingTitle)}</figcaption><blockquote><p>${esc(P.opening)}</p></blockquote></figure>
    </section>

    <section aria-labelledby="roles-title">
      <h2 id="roles-title">${esc(P.rolesTitle)}</h2>
      <dl class="roles">${P.roles.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
      <p>${rich(P.dataRules)}</p>
      <p>${rich(P.governance)}</p>
      <p>${rich(P.allianceFacts)}</p>
    </section>

    <section class="callout" aria-labelledby="boundary-title">
      <h2 id="boundary-title">${esc(P.boundaryTitle)}</h2>
      <p>${rich(P.boundary)}</p>
    </section>`;
  return { title: P.title, crumbs: [[P.title]], html, nav: "partnership" };
}
