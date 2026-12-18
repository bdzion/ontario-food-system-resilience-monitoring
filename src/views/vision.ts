import { enLive } from "../lang/en-live";
import { release } from "../data/live";
import { badge, esc } from "../ui/dom";
import { catalogueSection, mountCatalogue } from "./catalogue";
import type { View } from "./types";
import { enPages } from "../lang/en-pages";

const A = enPages.about;

const V = enLive.vision;

export function visionView(): View {
  const r = release();
  const live = r ? `${r.sources_ok} of ${r.sources_total}` : "—";
  const html = `
    <h1 id="page-title" tabindex="-1">${esc(A.title)}</h1>
    <p class="lede">${esc(A.lede)}</p>
    <h2>${esc(V.title)}</h2>
    <p>${esc(V.intro)}</p>
    <p class="legend-inline">${badge("observed")} running now on public figures · ${badge("assumed")} shown only as an example · ${badge("unknown")} needs partners</p>

    <section aria-labelledby="loop-title">
      <h2 id="loop-title">${esc(V.loopTitle)}</h2>
      <ol class="loop">${V.loop
        .map(([h, d, now], i) => `<li><span class="loop-n" aria-hidden="true">${i + 1}</span><h3>${esc(h)}</h3><p>${esc(d)}</p><p class="loop-now">${esc(now)}</p></li>`)
        .join("")}</ol>
      <p class="meta">Sources reporting at the last update · ${esc(live)}. <a href="#/evidence?panel=sources">See every source</a></p>
    </section>

    <section class="research-paths" aria-label="Evaluate early action">
      <a href="#/validation"><span>Test a warning</span><strong>What did earlier signals tell us? →</strong>Explore dated comparisons for prices, river flow and hay production.</a>
      <a href="#/action"><span>Evaluate an intervention</span><strong>What changed when people acted? →</strong>Compare harvest dates, household outcomes and the cost of waiting.</a>
    </section>
    <section aria-labelledby="levels-title">
      <h2 id="levels-title">${esc(V.levelsTitle)}</h2>
      <ol class="levels">${V.levels
        .map(([lvl, what, status], i) => `<li class="lvl-${i}"><strong>${esc(lvl)}</strong><span>${esc(what)}</span><span class="meta">${esc(status)}</span></li>`)
        .join("")}</ol>
    </section>

    <section aria-labelledby="layers-title">
      <h2 id="layers-title">${esc(V.layersTitle)}</h2>
      <p>${esc(V.layersIntro)}</p>
      <div class="table-wrap"><table class="layers">
        <thead><tr><th scope="col">${esc(V.colLayer)}</th><th scope="col">${badge("observed")} ${esc(V.colNow)}</th><th scope="col">${badge("unknown")} ${esc(V.colPartner)}</th><th scope="col">${esc(V.colDecision)}</th></tr></thead>
        <tbody>${V.layers.map(([a, b, c, d]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td><td class="partner">${esc(c)}</td><td>${esc(d)}</td></tr>`).join("")}</tbody>
      </table></div>
    </section>

    <section class="mock" aria-labelledby="mock-title">
      <h2 id="mock-title">${esc(V.mockTitle)}</h2>
      <p class="mock-tag">${badge("assumed")} ${esc(V.mockTag)}</p>
      <p>${esc(V.mockIntro)}</p>
      <div class="table-wrap"><table class="mock-table">
        <caption class="sr-only">${esc(V.mockTitle)}. ${esc(V.mockTag)}</caption>
        <thead><tr>${V.mockCols.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
        <tbody>${V.mockRows.map((row) => `<tr><th scope="row">${esc(row[0])}</th>${row.slice(1).map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></div>
      <p class="meta">${esc(V.mockNote)}</p>
    </section>

    <section aria-labelledby="road-title">
      <h2 id="road-title">${esc(V.roadmapTitle)}</h2>
      <ol class="roadmap">${V.roadmap.map(([h, d]) => `<li><h3>${esc(h)}</h3><p>${esc(d)}</p></li>`).join("")}</ol>
      <p><a href="#/partnership">The partnership proposal and first-meeting questions →</a></p>
    </section>

    ${catalogueSection(V.measuresTitle, V.measuresIntro)}

    <section aria-labelledby="more-title">
      <h2 id="more-title">${esc(A.moreTitle)}</h2>
      <ul class="more-cards">${A.more.map(([h, d, href]) => `<li><a href="${href}"><strong>${esc(h)}</strong><span>${esc(d)}</span></a></li>`).join("")}</ul>
    </section>

    <section class="callout" aria-labelledby="limits-title">
      <h2 id="limits-title">${esc(V.limitsTitle)}</h2>
      <ul>${V.limits.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    </section>`;
  return { title: A.title, crumbs: [[A.title]], html, nav: "about", mount: (root) => mountCatalogue(root) };
}
