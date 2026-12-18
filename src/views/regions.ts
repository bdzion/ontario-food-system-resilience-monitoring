import { atlas, bindAtlas, mapState } from "../ui/atlas";
import { en } from "../lang/en";
import { regions, type RegionRow } from "../data";
import { fmtDate, fmtNum } from "../lib/format";
import { badge, cite, esc, panel } from "../ui/dom";
import { hayTable } from "../ui/cards";
import { release } from "../data/live";
import { enLive } from "../lang/en-live";
import { go, type Route } from "../ui/router";
import type { View } from "./types";

const R = en.regions;

const cell = (v: number | null, suffix = "") => (v === null ? `<span class="missing">${esc(R.notSeparate)}</span>` : esc(`${fmtNum(v)}${suffix}`));

function detail(r: RegionRow): string {
  const caseId = R.caseFor[r.profile];
  const grouped = r.corn_bu_per_acre === null;
  return `<section class="region-detail" aria-labelledby="region-title">
    <h2 id="region-title">${esc(r.profile)}</h2>
    <p><strong>${esc(R.topic)}:</strong> ${esc(r.proposed_topic)}</p>
    <p class="next-q"><strong>${esc(R.question)}:</strong> ${esc(r.research_question)}</p>
    <div class="two-col">
      <article class="measure-card">
        <h3>${esc(R.structure(r.census_year))} ${badge("observed")}</h3>
        <dl class="kv">
          <dt>${esc(R.farms)}</dt><dd>${esc(fmtNum(r.farms))}</dd>
          <dt>${esc(R.area)}</dt><dd>${esc(fmtNum(r.farm_area_acres))} ${esc(R.unit.acres)}</dd>
          <dt>${esc(R.cropland)}</dt><dd>${esc(fmtNum(r.cropland_acres))} ${esc(R.unit.acres)}</dd>
        </dl>
        <p class="meta"><a href="${esc(r.profile_url)}" rel="noopener noreferrer" target="_blank">${esc(R.profile)} (PDF)<span class="sr-only"> (opens in a new tab)</span></a> ${cite([3])}</p>
      </article>
      <article class="measure-card">
        <h3>${esc(R.corn(r.corn_year, fmtDate(r.corn_release_as_of)))} ${grouped ? badge("unknown") : badge("observed")}</h3>
        ${
          grouped
            ? `<p>${esc(R.groupedNote)}</p>`
            : `<dl class="kv">
          <dt>${esc(R.customers)}</dt><dd>${cell(r.insured_customers)}</dd>
          <dt>${esc(R.insuredAcres)}</dt><dd>${cell(r.insured_acres)} ${esc(R.unit.acres)}</dd>
          <dt>${esc(R.yield)}</dt><dd>${cell(r.corn_bu_per_acre)} ${esc(R.unit.bu)}</dd>
          <dt>${esc(R.afy)}</dt><dd>${cell(r.average_farm_yield_bu_per_acre)} ${esc(R.unit.bu)}</dd>
          <dt>${esc(R.pctAfy)}</dt><dd><strong>${cell(r.yield_pct_of_afy, "%")}</strong></dd>
          <dt>${esc(R.reported)}</dt><dd><strong>${cell(r.fully_reported_pct, "%")}</strong></dd>
        </dl>`
        }
        <p class="meta">${esc(R.cornNote)} ${cite([r.corn_source_id])}</p>
      </article>
    </div>
    ${release()?.hay?.counties.some((c) => c.county === r.profile) ? `<section aria-labelledby="hay-now"><h3 id="hay-now">${esc(enLive.monitor.hayTitle)}: ${esc(r.profile)} ${badge("observed")}</h3><p class="meta">${esc(enLive.monitor.hayIntro(release()!.hay!.year))}</p>${hayTable([r.profile, "Ontario"])}</section>` : ""}
    ${["Peterborough","Thunder Bay"].includes(r.profile) ? `<p><a href="#/forage?area=${encodeURIComponent(r.profile)}">Did July river flows warn of a poor hay harvest in ${esc(r.profile)}? →</a></p>` : ""}
    ${r.profile === "Peterborough" ? `<p class="notice">${esc(R.geoNote)}</p>` : ""}
    ${caseId ? `<p><a class="btn" href="#/timelines?c=${caseId}">${esc(R.toCase)} →</a> <span class="meta">${esc(R.toCaseNote)}</span></p>` : ""}
  </section>`;
}

export function regionsView(route: Route): View {
  const rs = regions();
  const state = mapState(route);
  const r = rs.find(x=>x.profile===state.active.id)!;
  const html = `
    <div class="regional-intro">
      <section>
        <p class="eyebrow">Ontario · Regional profiles</p>
        <h1 id="page-title" tabindex="-1">${esc(R.title)}</h1>
        <p class="lede">${esc(R.intro)}</p>
      <nav aria-label="${esc(R.pick)}">
        <h2 class="small-h">${esc(R.pick)}</h2>
        <ul class="stage-list">${rs
          .map(
            (x) =>
              `<li><a href="#/regions?p=${encodeURIComponent(x.profile)}" class="${x.profile === r.profile ? "on" : ""}"${x.profile === r.profile ? ' aria-current="true"' : ""}>${esc(x.profile)}${x.corn_bu_per_acre === null ? ` <span class="meta">(${esc(en.labels.unknown.toLowerCase())} corn row)</span>` : ""}</a></li>`,
          )
          .join("")}</ul>
      </nav>
        <p class="meta">${esc(R.mapScope)}</p>
        <a href="#region-title" data-jump="region-title">Read the ${esc(r.profile)} profile ↓</a>
      </section>
      ${atlas(route,state)}
    </div>
    <div class="regional-tabs"><a href="${esc("#/?layer=hay&p="+encodeURIComponent(r.profile))}">Compare hay yields →</a><a href="#/?layer=flow">Explore river gauges →</a></div>
    ${panel("regional profile", () => detail(r))}
    <details class="table-alt" open>
      <summary>${esc(R.coverageTitle)}</summary>
      ${panel("regional coverage", () => `<div class="table-wrap"><table>
        <thead><tr><th scope="col">Place</th><th scope="col">${esc(R.farms)} (2021)</th><th scope="col">${esc(R.pctAfy)} (2025)</th><th scope="col">${esc(R.reported)}</th><th scope="col">${esc(R.topic)}</th></tr></thead>
        <tbody>${rs
          .map((x) => `<tr><th scope="row">${esc(x.profile)}</th><td>${esc(fmtNum(x.farms))}</td><td>${cell(x.yield_pct_of_afy, "%")}</td><td>${cell(x.fully_reported_pct, "%")}</td><td>${esc(x.proposed_topic)}</td></tr>`)
          .join("")}</tbody></table></div>
        <p class="meta">${esc(R.cornNote)} ${cite([37])}</p>`)}
    </details>`;
  return { title: R.title, crumbs: [[R.title, "#/regions"], [r.profile]], html, nav: "regions", mount: bindAtlas, reset: () => go(["regions"]) };
}
