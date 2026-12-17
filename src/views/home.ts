import { en } from "../lang/en";
import { esc, rich } from "../ui/dom";
import type { View } from "./types";

export function homeView(): View {
  const t = en.home;
  const html = `
  <section class="hero" aria-labelledby="page-title">
    <h1 id="page-title" tabindex="-1">${esc(en.lab.full)}</h1>
    <p class="lede">${esc(t.question)}</p>
    <div class="paths">
      <a class="btn primary big-btn" href="#/case/forage">${esc(t.primary)} <span aria-hidden="true">→</span></a>
      <p class="path-note">${esc(t.primaryNote)}</p>
      <p class="secondary-paths">
        <a href="#/ontario">${esc(t.explore)}</a>
        <a href="#/evidence">${esc(t.evidence)}</a>
      </p>
    </div>
  </section>

  <section class="scope" aria-labelledby="scope-title">
    <h2 id="scope-title">${esc(t.scopeTitle)}</h2>
    <ul class="tick-list">${t.scope.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
  </section>

  <section class="think" aria-labelledby="think-title">
    <h2 id="think-title">${esc(t.thinkTitle)}</h2>
    ${t.think.map((p) => `<p>${rich(p)}</p>`).join("")}
    <ol class="ladder">${t.lines
      .map(([name, desc], i) => `<li><span class="ladder-n" aria-hidden="true">${i + 1}</span><strong>${esc(name)}</strong><span>${esc(desc)}</span></li>`)
      .join("")}</ol>
    <p>${esc(t.thinkClose)}</p>
  </section>

  <div class="two-col">
    <section aria-labelledby="rq-title">
      <h2 id="rq-title">${esc(t.rqTitle)}</h2>
      <p>${esc(t.rq)}</p>
    </section>
    <section aria-labelledby="alliance-title">
      <h2 id="alliance-title">${esc(t.allianceTitle)}</h2>
      <p>${rich(t.alliance)}</p>
      <p class="meta"><a href="#/partnership">${esc(t.allianceLink)}</a></p>
    </section>
  </div>`;
  return { title: en.lab.full, crumbs: [], html, nav: "home" };
}
