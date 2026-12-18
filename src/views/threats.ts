/** Section 3: the threats. Five kinds of disruption, each linked to its indicators and timeline. */
import { disruptions } from "../ui/disruptions";
import type { Route } from "../ui/router";
import { enPages } from "../lang/en-pages";
import { scenarios } from "../data";
import { LINKED, THREAT_ORDER } from "../data/links";
import { release } from "../data/live";
import { facts, fill } from "../lib/timeline";
import { indicatorCard } from "../ui/cards";
import { badge, cite, esc } from "../ui/dom";
import type { View } from "./types";
import { pageHead } from "../ui/layout";

const T = enPages.threats;

export function threatsView(route?:Route): View {
  const { choices, visible, related } = disruptions("threats",route);
  const all = scenarios();
  const cards = THREAT_ORDER.map((id, i) => {
    if (!visible(id)) return "";
    const c = all.find((x) => x.id === id)!;
    const k = T.cards[id];
    const f = facts(c);
    const real = k.status !== "no";
    const link = LINKED[id];
    const today = release()
      ? `<details class="threat-today"><summary>${esc(T.labels.todayTitle)}: ${esc(T.labels.watch.toLowerCase())}</summary><div class="ind-grid compact">${link.cards.map((x) => indicatorCard(x, true)).join("")}</div></details>`
      : "";
    return `<article class="threat" id="threat-${id}" aria-labelledby="th-${id}">
      <header class="threat-head">
        <p class="threat-n">${i + 1}</p>
        <h2 id="th-${id}">${esc(k.name)}</h2>
      </header>
      <dl class="threat-dl">
        <div><dt>${esc(T.labels.what)}</dt><dd>${esc(k.what)}</dd></div>
        <div><dt>${esc(T.labels.who)}</dt><dd>${esc(k.who)}</dd></div>
        <div><dt>${esc(T.labels.speed)}</dt><dd>${esc(fill(k.speed, f.vals))} ${badge("assumed")}</dd></div>
        <div><dt>${esc(T.labels.line)}</dt><dd>${esc(k.line)}</dd></div>
        <div class="wide"><dt>${esc(T.labels.happened)}</dt><dd><strong>${esc(T.status[k.status])}.</strong> ${esc(k.happened)} ${cite(k.cites)} ${real ? badge("observed") : ""}</dd></div>
      </dl>
      ${today}
      <p class="threat-links"><a class="btn" href="#/timelines?c=${id}">${esc(T.labels.timeline)} →</a> <a href="#/case/${id}">${esc(T.labels.example)}</a></p>
    </article>`;
  }).join("");

  const html = `
    ${pageHead({ eyebrow: "Step 3 of 4", title: T.title, lede: T.lede, aside: `<h2 class="small-h">How to read these cases</h2><p>${esc(T.intro)}</p>` })}
    ${choices}
    <div class="threats" aria-live="polite">${cards}</div>
    <section class="callout" aria-labelledby="other-title">
      <h2 id="other-title">${esc(T.otherTitle)}</h2>
      <dl class="other-dl">${T.others.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>
    </section>
    <p class="next-section"><a class="btn primary" href="${related}">Next · 4 · ${esc(enPages.nav.timelines)} →</a></p>`;
  return { title: T.title, crumbs: [[T.title]], html, nav: "threats" };
}

