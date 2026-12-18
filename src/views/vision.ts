/** About the Lab: what it can do, shown at the level of capability rather than a work plan. */
import { enLive } from "../lang/en-live";
import { release } from "../data/live";
import { badge, esc } from "../ui/dom";
import { pageHead, split } from "../ui/layout";
import { catalogueSection, mountCatalogue } from "./catalogue";
import type { View } from "./types";
import { enPages } from "../lang/en-pages";

const A = enPages.about;
const V = enLive.vision;

function glance(): string {
  const r = release();
  const groc = r?.series.cpi_food_stores_on?.points ?? [];
  const from = groc[0]?.t.slice(0, 4);
  const items: [string, string][] = [
    [r ? `${r.sources_ok} of ${r.sources_total}` : "—", "public sources that responded at the last check"],
    [from ? `${from}–${groc[groc.length-1].t.slice(0,4)}` : "—", "monthly price history used to test past warnings"],
    [String(r?.rivers?.stations.length ?? "—"), "river gauges compared with earlier years"],
    ["5", "threats worked through as timelines"],
  ];
  return `<h2 class="small-h">${esc(A.glanceTitle)}</h2>
    <dl class="glance">${items.map(([v, l]) => `<div><dt>${esc(v)}</dt><dd>${esc(l)}</dd></div>`).join("")}</dl>
    <p class="meta"><a href="#/evidence?panel=sources">See every source and its status →</a></p>`;
}

export function visionView(): View {
  const html = `
    ${pageHead({ eyebrow: "About the Lab", title: A.title, lede: A.lede, aside: glance() })}

    <nav class="lab-jumps text-links" aria-label="Explore the Lab">
      <a href="#mock-title" data-jump="mock-title">See a sample briefing ↓</a><a href="#need-title" data-jump="need-title">What it would take ↓</a><a href="#/?example=forage">Test an early decision →</a>
    </nav>
    <section aria-labelledby="loop-title">
      <h2 id="loop-title">${esc(V.title)}</h2>
      <p>${esc(V.intro)}</p>
      <ol class="loop">${V.loop
        .map(([h, d, now], i) => `<li><span class="loop-n" aria-hidden="true">${i + 1}</span><h3>${esc(h)}</h3><p>${esc(d)}</p><p class="loop-now">${esc(now)}</p></li>`)
        .join("")}</ol>
    </section>

    ${split("levels-title", V.levelsTitle, `<p>A shock abroad can reach an Ontario farm through prices, suppliers and transport. Compare the <a href="https://bdzion.github.io/global-food-system-observatory/">global</a> and <a href="https://bdzion.github.io/canada-food-system-observatory/">Canadian</a> observatories with <a href="#/regions">Ontario’s regional profiles</a>. The <a href="https://bdzion.github.io/food_system_resilience_lab/">Food System Resilience Lab</a> explains the approach.</p>`,
      `<ol class="levels">${V.levels.map(([lvl, what, status], i) => `<li class="lvl-${i}"><strong>${esc(lvl)}</strong><span>${esc(what)}</span><span class="meta">${esc(status)}</span></li>`).join("")}</ol>`)}

    <section aria-labelledby="layers-title">
      <h2 id="layers-title">${esc(V.layersTitle)}</h2>
      <p>${esc(V.layersIntro)}</p>
      <div class="table-wrap"><table class="layers">
        <thead><tr><th scope="col">${esc(V.colLayer)}</th><th scope="col">${badge("observed")} ${esc(V.colNow)}</th><th scope="col">${badge("unknown")} ${esc(V.colPartner)}</th><th scope="col">${esc(V.colDecision)}</th></tr></thead>
        <tbody>${V.layers.map(([a, b, c, d]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td><td class="partner">${esc(c)}</td><td>${esc(d)}</td></tr>`).join("")}</tbody>
      </table></div>
    </section>

    <section class="mock split" aria-labelledby="mock-title">
      <div class="split-head">
        <h2 id="mock-title">${esc(V.mockTitle)}</h2>
        <p class="mock-tag">${badge("assumed")} ${esc(V.mockTag)}</p>
        <p>${esc(V.mockIntro)}</p>
      </div>
      <div class="split-body">
        <h3 class="pilot-head">Which farms could run out before delivery?</h3>
        <p class="meta">Each block represents one participating farm. Amber marks a gap between feed on hand and delivery time.</p>
        <div class="pilot">${V.mockRows.map(([name,n,,risk])=>`<div><strong>${esc(name)}</strong><span aria-hidden="true" style="grid-template-columns:repeat(${Math.max(...V.mockRows.map(r=>Number(r[1])))},1fr)">${Array.from({length:Number(n)},(_,i)=>`<i class="${i<Number(risk)?"gap":""}"></i>`).join("")}</span><b>${esc(risk)} of ${esc(n)}<span class="sr-only"> farms below delivery time</span></b></div>`).join("")}</div>
        <p><strong>Who to call first?</strong> In this example, over half the farms reporting in County B could run out before the next delivery. A coordinator could check which loads are booked and whether another carrier can help.</p>
        <details><summary>Read the figures for these three examples</summary>
        <div class="table-wrap"><table class="mock-table">
          <caption class="sr-only">${esc(V.mockTitle)}. ${esc(V.mockTag)}</caption>
          <thead><tr>${V.mockCols.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
          <tbody>${V.mockRows.map((row) => `<tr><th scope="row">${esc(row[0])}</th>${row.slice(1).map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
        </table></div></details>
        <p class="meta">${esc(V.mockNote)}</p>
      </div>
    </section>

    <section class="band" aria-labelledby="need-title">
      <div class="band-head"><h2 id="need-title">${esc(V.needTitle)}</h2><p>${esc(V.needIntro)}</p></div>
      <ol class="need">${V.need.map(([h, d]) => `<li><h3>${esc(h)}</h3><p>${esc(d)}</p></li>`).join("")}</ol>
    </section>

    <section class="research-paths" aria-label="Evidence">
      <a href="#/validation"><span>Evidence 1 · Past warnings</span><strong>Did past warnings come true? →</strong>How often price and river warnings were followed by trouble, and how often they were false alarms.</a>
      <a href="#/action"><span>Evidence 2 · Early action</span><strong>Does acting early help? →</strong>What studies show about the benefit of acting sooner, and what is still unknown.</a>
    </section>

    ${catalogueSection(V.measuresTitle, V.measuresIntro)}

    <div class="about-foot">
      <section aria-labelledby="more-title">
        <h2 id="more-title">${esc(A.moreTitle)}</h2>
        <ul class="more-cards">${A.more.map(([h, d, href]) => `<li><a href="${href}"><strong>${esc(h)}</strong><span>${esc(d)}</span></a></li>`).join("")}</ul>
      </section>
      <section class="callout" aria-labelledby="limits-title">
        <h2 id="limits-title">${esc(V.limitsTitle)}</h2>
        <ul>${V.limits.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </section>
    </div>`;
  return { title: A.title, crumbs: [[A.title]], html, nav: "about", mount: (root) => mountCatalogue(root) };
}
