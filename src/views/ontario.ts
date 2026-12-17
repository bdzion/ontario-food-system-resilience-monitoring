import { en } from "../lang/en";
import { baseline, sourceById, type BaselineRow } from "../data";
import { fmtNum, operatorWord } from "../lib/format";
import { badge, cite, esc, panel, rich } from "../ui/dom";
import { go, type Route } from "../ui/router";
import type { View } from "./types";

const O = en.ontario;

/** "more than CAD 52.8 billion", "1,544,000 head", "about 10.4 million tonnes". */
export function valueText(r: BaselineRow): string {
  const op = operatorWord(r.operator);
  const pre = op && op !== "calculated" ? `${op} ` : "";
  const v = fmtNum(r.value, 3);
  if (r.unit === "billion CAD") return `${pre}CAD ${v} billion`;
  if (r.unit === "billion chained 2017 CAD") return `${pre}CAD ${v} billion (chained 2017 dollars)`;
  if (r.unit === "percent") return `${pre}${v}%`;
  if (r.unit.startsWith("percent ")) return `${pre}${v}% ${r.unit.slice(8)}`;
  return `${pre}${v} ${r.unit}`;
}

function measureCard(r: BaselineRow): string {
  const src = sourceById(r.source_id);
  const status = r.operator === "derived" ? badge("calculated") : badge("observed");
  return `<article class="measure-card">
    <p class="measure-label">${esc(r.description)}</p>
    <p class="measure-value">${esc(valueText(r))}</p>
    <p class="meta">${status} ${esc(en.labels.period)}: ${esc(r.period)} · ${cite([r.source_id])} ${src ? esc(src.owner) : ""}</p>
    <p>${esc(r.interpretation)}</p>
  </article>`;
}

export function ontarioView(route: Route): View {
  const rows = baseline();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const stageId = route.params.get("stage") ?? O.stages[0].id;
  const stage = O.stages.find((s) => s.id === stageId) ?? O.stages[0];
  const mIndex = Math.max(0, Math.min(stage.measures.length - 1, Number(route.params.get("m")) || 0));
  const measureId = stage.measures[mIndex];
  const gdp = byId.get("gdp");
  const emp = byId.get("employment");

  const html = `
    <h1 id="page-title" tabindex="-1">${esc(O.title)}</h1>
    <p class="lede">${esc(O.intro)}</p>
    ${panel("Ontario headline", () => `<p class="headline-fact">${rich(O.headline, { gdp: esc(gdp ? valueText(gdp) : "—"), employment: esc(emp ? "more than one in ten" : "—") })}</p>`)}
    <p class="notice">${esc(O.rule)}</p>

    <div class="stage-layout">
      <nav aria-label="${esc(O.stagePick)}">
        <h2 class="small-h">${esc(O.stagePick)}</h2>
        <ol class="stage-list">${O.stages
          .map(
            (s, i) =>
              `<li><a href="#/ontario?stage=${s.id}" class="${s.id === stage.id ? "on" : ""}"${s.id === stage.id ? ' aria-current="true"' : ""}><span class="n" aria-hidden="true">${i + 1}</span> ${esc(s.name)}</a></li>`,
          )
          .join("")}</ol>
      </nav>
      <section class="stage-detail" aria-labelledby="stage-title" aria-live="polite">
        <h2 id="stage-title">${esc(stage.name)}</h2>
        <p><strong>${esc(O.follow)}:</strong> ${esc(stage.follow)}</p>
        ${panel("Ontario measure", () =>
          measureId && byId.get(measureId)
            ? measureCard(byId.get(measureId)!)
            : `<article class="measure-card empty">${badge("unknown")}<p class="measure-value">${esc(O.noMeasure)}</p><p>${esc(O.noMeasureWhy)}</p></article>`,
        )}
        ${stage.measures.length > 1 ? `<p><button type="button" class="btn" data-next-measure>${esc(O.another)} (${mIndex + 1} of ${stage.measures.length})</button></p>` : ""}
        <p><strong>${esc(O.depends)}:</strong> ${rich(stage.depends)}</p>
        <p class="next-q"><strong>${esc(O.next)}:</strong> ${esc(stage.next)}</p>
        ${"case" in stage && stage.case ? `<p><a href="#/case/${stage.case}">${esc(O.toCase)} →</a></p>` : ""}
      </section>
    </div>

    <details class="table-alt">
      <summary>${esc(O.tableTitle)}</summary>
      ${panel("Ontario table", () => `<div class="table-wrap"><table>
        <thead><tr><th scope="col">${esc(O.colMeasure)}</th><th scope="col">${esc(en.labels.period)}</th><th scope="col">${esc(O.colValue)}</th><th scope="col">${esc(en.labels.source)}</th><th scope="col">${esc(O.colRead)}</th></tr></thead>
        <tbody>${rows
          .map((r) => `<tr><th scope="row">${esc(r.description)}</th><td>${esc(r.period)}</td><td>${esc(valueText(r))}</td><td>${cite([r.source_id])}</td><td>${esc(r.interpretation)}</td></tr>`)
          .join("")}</tbody></table></div>`)}
    </details>`;

  return {
    title: O.title,
    crumbs: [[O.title, "#/ontario"], [stage.name]],
    html,
    nav: "ontario",
    reset: () => go(["ontario"]),
    mount: (root) => {
      root.querySelector("[data-next-measure]")?.addEventListener("click", () => {
        go(["ontario"], { stage: stage.id, m: (mIndex + 1) % stage.measures.length });
      });
    },
  };
}
