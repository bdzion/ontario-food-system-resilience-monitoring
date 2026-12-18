/** Section 1: the system. How food moves through Ontario and where it can break. */
import { enPages } from "../lang/en-pages";
import { esc } from "../ui/dom";
import type { Route } from "../ui/router";
import { stageExplorer } from "./ontario";
import type { View } from "./types";
import { pageHead } from "../ui/layout";

const S = enPages.system;

export function systemView(route: Route): View {
  const ex = stageExplorer(route);
  const html = `
    ${pageHead({ eyebrow: "Step 1 of 4", title: S.title, lede: S.lede, aside: `<h2 class="small-h">On this page</h2><ol class="toc"><li><a href="#map-title" data-jump="map-title">${esc(S.mapTitle)}</a></li><li><a href="#lines-title" data-jump="lines-title">${esc(S.linesTitle)}</a></li><li><a href="#chain-home" data-jump="chain-home">${esc(S.chainTitle)}</a></li><li><a href="#explore-title" data-jump="explore-title">${esc(S.exploreTitle)}</a></li><li><a href="#regions-title" data-jump="regions-title">${esc(S.regionsTitle)}</a></li></ol>` })}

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

    <section class="think split" aria-labelledby="lines-title">
      <div class="split-head"><h2 id="lines-title">${esc(S.linesTitle)}</h2>
      <p>${esc(S.linesIntro)}</p></div>
      <div class="split-body"><ol class="ladder">${S.lines
        .map(([name, desc], i) => `<li><span class="ladder-n" aria-hidden="true">${i + 1}</span><strong>${esc(name)}</strong><span>${esc(desc)}</span></li>`)
        .join("")}</ol>
      <p>${esc(S.linesClose)}</p></div>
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

    <section class="split" aria-labelledby="regions-title">
      <div class="split-head"><h2 id="regions-title">${esc(S.regionsTitle)}</h2></div>
      <div class="split-body"><p>${esc(S.regionsIntro)}</p>
      <p><a class="btn" href="#/regions">${esc(S.regionsLink)} →</a></p></div>
    </section>

    <p class="next-section"><a class="btn primary" href="#/indicators">Next: 2 · ${esc(enPages.nav.indicators)} →</a></p>`;
  return { title: S.title, crumbs: [[S.title]], html, nav: "system", mount: ex.mount };
}
