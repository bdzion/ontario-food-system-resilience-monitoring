/** Section 1: the system. How food moves through Ontario and where it can break. */
import { enPages } from "../lang/en-pages";
import { esc } from "../ui/dom";
import type { Route } from "../ui/router";
import { stageExplorer } from "./ontario";
import type { View } from "./types";

const S = enPages.system;

export function systemView(route: Route): View {
  const ex = stageExplorer(route);
  const html = `
    <p class="eyebrow">1 · ${esc(S.title)}</p>
    <h1 id="page-title" tabindex="-1">${esc(S.title)}</h1>
    <p class="lede">${esc(S.lede)}</p>

    <section aria-labelledby="map-title">
      <h2 id="map-title">${esc(S.mapTitle)}</h2>
      <p>${esc(S.mapIntro)}</p>
      <ol class="flow-map">${S.nodes
        .map(
          (n, i) => `<li class="flow-node">
            <h3><span class="flow-n" aria-hidden="true">${i + 1}</span> ${esc(n.name)}</h3>
            <p class="flow-k">${esc(S.canBreak)}</p>
            <ul>${n.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
            <p class="flow-k">${esc(S.watched)}</p>
            <p class="flow-ind">${n.ind.map((x) => esc(x)).join(" · ")}</p>
          </li>`,
        )
        .join("")}</ol>
      <p class="meta">${esc(S.mapNote)}</p>
    </section>

    <section class="think" aria-labelledby="lines-title">
      <h2 id="lines-title">${esc(S.linesTitle)}</h2>
      <p>${esc(S.linesIntro)}</p>
      <ol class="ladder">${S.lines
        .map(([name, desc], i) => `<li><span class="ladder-n" aria-hidden="true">${i + 1}</span><strong>${esc(name)}</strong><span>${esc(desc)}</span></li>`)
        .join("")}</ol>
      <p>${esc(S.linesClose)}</p>
    </section>

    <section aria-labelledby="chain-home">
      <h2 id="chain-home">${esc(S.chainTitle)}</h2>
      <p>${esc(S.chainIntro)}</p>
      <ol class="chain-home">${S.chainCards
        .map(([name, desc, href, site], i) => {
          const ext = href.startsWith("http");
          return `<li><a href="${esc(href)}"${ext ? ' rel="noopener" target="_blank"' : ""}><span class="chain-head"><span class="chain-n" aria-hidden="true">${i + 1}</span><strong>${esc(name)}</strong></span><span>${esc(desc)}</span><span class="meta">${esc(site)}${ext ? " ↗" : ""}</span>${ext ? '<span class="sr-only"> (opens in a new tab)</span>' : ""}</a></li>`;
        })
        .join("")}</ol>
    </section>

    <section aria-labelledby="explore-title">
      <h2 id="explore-title">${esc(S.exploreTitle)}</h2>
      <p>${esc(S.exploreIntro)}</p>
      ${ex.html}
    </section>

    <section aria-labelledby="regions-title">
      <h2 id="regions-title">${esc(S.regionsTitle)}</h2>
      <p>${esc(S.regionsIntro)}</p>
      <p><a class="btn" href="#/regions">${esc(S.regionsLink)} →</a></p>
    </section>

    <p class="next-section"><a class="btn primary" href="#/indicators">Next: 2 · ${esc(enPages.nav.indicators)} →</a></p>`;
  return { title: S.title, crumbs: [[S.title]], html, nav: "system", mount: ex.mount };
}
