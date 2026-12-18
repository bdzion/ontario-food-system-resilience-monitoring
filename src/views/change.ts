import { en } from "../lang/en";
import { scenarios } from "../data";
import { cite, esc } from "../ui/dom";
import { go, type Route } from "../ui/router";
import type { View } from "./types";

const C = en.change;

export function changeView(route: Route): View {
  const p = route.params;
  const pattern = C.patterns.find((x) => x.id === p.get("k")) ?? C.patterns[0];
  const optIdx = p.get("opt") === "0" || p.get("opt") === "1" ? Number(p.get("opt")) : null;
  const actor = pattern.actors.includes(p.get("a") ?? "") ? p.get("a")! : "";
  const outcome = pattern.outcomes.includes(p.get("o") ?? "") ? p.get("o")! : "";
  const from = scenarios().find((s) => s.id === p.get("from"));
  const base = { k: pattern.id, from: from?.id ?? null };

  const table = `<div class="table-wrap"><table class="compare">
    <caption>${esc(C.compare)} · <span class="meta">${esc(C.indicative)}</span></caption>
    <thead><tr><th scope="col"><span class="sr-only">Question</span></th>${pattern.options.map((o) => `<th scope="col">${esc(o[0])}</th>`).join("")}</tr></thead>
    <tbody>${C.rows.map((row, r) => `<tr><th scope="row">${esc(row)}</th>${pattern.options.map((o) => `<td>${esc(o[r + 1])}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>`;

  const radios = (name: string, values: string[], current: string, label: string) => `<fieldset class="pick-group"><legend>${esc(label)}</legend>
    ${values.map((v, i) => `<label class="radio"><input type="radio" name="${name}" value="${esc(name === "opt" ? String(i) : v)}" data-pick="${name}" ${(name === "opt" ? String(optIdx) === String(i) : v === current) ? "checked" : ""}> ${esc(v)}</label>`).join("")}
  </fieldset>`;

  const plan =
    optIdx !== null && actor && outcome
      ? `<p class="plan" role="status"><strong>${esc(C.summary(actor, pattern.options[optIdx][0], outcome))}</strong></p>`
      : `<p class="meta" role="status">${esc(C.pickAll)}</p>`;

  const html = `
    <h1 id="page-title" tabindex="-1">${esc(C.title)}</h1>
    <p class="lede">${esc(C.intro)}</p>
    ${from ? `<p class="meta">From the worked example: <a href="#/case/${from.id}?step=6">${esc(en.cases[from.id].service)}</a></p>` : ""}
    <div class="stage-layout">
      <nav aria-label="${esc(C.pick)}">
        <h2 class="small-h">${esc(C.pick)}</h2>
        <ol class="stage-list">${C.patterns
          .map((x, i) => `<li><a href="#/change?k=${x.id}" class="${x.id === pattern.id ? "on" : ""}"${x.id === pattern.id ? ' aria-current="true"' : ""}><span class="n" aria-hidden="true">${i + 1}</span> ${esc(x.name)}</a></li>`)
          .join("")}</ol>
      </nav>
      <section aria-labelledby="pattern-title">
        <h2 id="pattern-title">${esc(pattern.name)} ${pattern.cite.length ? cite(pattern.cite) : ""}</h2>
        <p><strong>${esc(C.recurred)}:</strong> ${esc(pattern.recurred)}</p>
        ${table}
        <div class="picks">
          ${radios("opt", pattern.options.map((o) => o[0]), "", C.option)}
          ${radios("a", pattern.actors, actor, C.actor)}
          ${radios("o", pattern.outcomes, outcome, C.outcome)}
        </div>
        ${plan}
        <h3>${esc(C.tradeTitle)}</h3>
        <p>${esc(C.trade)}</p>
        <p class="notice">${esc(C.test)}</p>
      </section>
    </div>`;

  return {
    title: C.title,
    crumbs: [[C.title, "#/change"], [pattern.name]],
    html,
    nav: "about",
    reset: () => go(["change"]),
    mount: (root) => {
      root.addEventListener("change", (e) => {
        const el = e.target as HTMLInputElement;
        const k = el.dataset.pick;
        if (!k) return;
        go(["change"], { ...base, opt: optIdx, a: actor, o: outcome, [k]: el.value });
      });
    },
  };
}
