/**
 * Ontario this week: the live monitoring layer.
 * Reads the daily release; offers live checks straight to the providers.
 */
import type { Route } from "../ui/router";
import { saveSeries } from "../ui/trend";
import { enLive } from "../lang/en-live";
import { release } from "../data/live";
import { liveAlerts, liveFlow, liveFx } from "../data/livecheck";
import { fmtDate, fmtNum, fmtPct } from "../lib/format";
import { changeText, sparkline } from "../lib/indicators";
import { alertsBlock, alertsList, hayTable, indicatorCard, riverRow, riversTable } from "../ui/cards";
import { announce, badge, esc } from "../ui/dom";
import type { View } from "./types";
import { pageHead } from "../ui/layout";

const L = enLive.monitor;
const S = enLive.stages;
const ORDER = ["land", "inputs", "production", "processing", "markets", "households"] as const;

function pctChange(points: { t: string; v: number | null }[]): { latest: { t: string; v: number } | null; pct: number | null; prior: string | null } {
  const pts = points.filter((p) => p.v !== null) as { t: string; v: number }[];
  const last = pts.at(-1) ?? null;
  if (!last) return { latest: null, pct: null, prior: null };
  const [y, m] = last.t.split("-");
  const prior = pts.find((p) => p.t.startsWith(`${Number(y) - 1}-${m}`));
  return { latest: last, pct: prior ? (100 * (last.v - prior.v)) / prior.v : null, prior: prior?.t ?? null };
}

function chainBlock(): string {
  const r = release();
  const ca = r?.canada;
  const gl = r?.global;
  const line = (label: string, pts?: { t: string; v: number | null }[]) => {
    if (!pts?.length) return "";
    const c = pctChange(pts);
    return `<li><strong>${esc(label)}</strong>: ${c.latest ? `${fmtNum(c.latest.v, 1)} in ${esc(fmtDate(c.latest.t).replace(/ \d+,/, ""))}, ${esc(changeText(c.pct))}` : "—"} ${sparkline(pts.slice(-24), 110, 26)}</li>`;
  };
  const on = ca?.provincial_food_inflation ?? [];
  const sorted = [...on].sort((a, b) => b.yoy - a.yoy);
  const rank = sorted.findIndex((x) => x.id === "ON") + 1;
  return `<section class="chain" aria-labelledby="chain-title">
    <h2 id="chain-title">${esc(L.chainTitle)}</h2>
    <p>${esc(L.chainIntro)}</p>
    <div class="chain-grid">
      <article class="chain-card">
        <h3><span class="chain-n" aria-hidden="true">1</span> ${esc(L.globalTitle)}</h3>
        <ul class="plain">${line(L.worldFood, ca?.world_food.points)}${line(L.worldFert, ca?.world_fertilizer.points)}</ul>
        ${gl ? `<p class="meta">${esc(L.feeds)}:</p><ul class="feeds">${gl.feeds.map((f) => `<li>${esc(f.label)}: <span class="${f.status === "available" ? "" : "flag stale"}">${esc(f.status)}</span>${f.latest ? `, latest ${esc(f.latest)}` : ""}</li>`).join("")}</ul>` : ""}
        <p class="meta">${gl ? esc(L.releaseLine("Global", gl.release_id)) : ""}</p>
        <p><a href="https://bdzion.github.io/global-food-system-observatory/" rel="noopener" target="_blank">${esc(L.globalLink)}<span class="sr-only"> (opens in a new tab)</span></a></p>
      </article>
      <article class="chain-card">
        <h3><span class="chain-n" aria-hidden="true">2</span> ${esc(L.canadaTitle)}</h3>
        <ul class="plain">${line(L.rail, ca?.rail_freight.points)}</ul>
        ${rank ? `<p>${esc(L.provRank(rank, sorted.length, `${fmtPct(sorted[rank - 1].yoy, 1, true)} from a year earlier`))}</p>` : ""}
        <p class="meta">${ca ? esc(L.releaseLine("Canada", ca.release_id)) : ""}</p>
        <p><a href="https://bdzion.github.io/canada-food-system-observatory/" rel="noopener" target="_blank">${esc(L.canadaLink)}<span class="sr-only"> (opens in a new tab)</span></a></p>
      </article>
      <article class="chain-card here">
        <h3><span class="chain-n" aria-hidden="true">3</span> ${esc(L.ontarioTitle)}</h3>
        <p>${esc(enLive.home.chainCards[2][1])}</p>
        <p><a href="#monitor-stages" data-jump="monitor-stages">${esc(L.jump)}: ${esc(S.land[0])} →</a></p>
      </article>
    </div>
  </section>`;
}

function wholesaleBlock(): string {
  const w = release()?.canada?.toronto_wholesale ?? [];
  if (!w.length) return "";
  return `<section class="wholesale" aria-labelledby="ws-title">
    <h3 id="ws-title">${esc(L.wholesaleTitle)} ${badge("observed")}</h3>
    <p class="meta">${esc(L.wholesaleIntro)}</p>
    <div class="table-wrap"><table><thead><tr><th scope="col">Item</th><th scope="col">Latest asking price (middle of range)</th><th scope="col">Four weeks earlier</th><th scope="col">Change</th></tr></thead><tbody>${w
      .map((s) => {
        const last = s.points.at(-1);
        const earlier = last ? s.points.find((p) => Date.parse(p.t) >= Date.parse(last.t) - 30 * 86400000) : undefined;
        const pct = last && earlier ? (100 * (last.mid - earlier.mid)) / earlier.mid : null;
        return `<tr><th scope="row">${esc(s.label)}<br><span class="meta">${esc(s.package)}</span></th><td>${last ? `$${fmtNum(last.mid, 2)} <span class="meta">(${esc(fmtDate(last.t))})</span>` : "—"}</td><td>${earlier ? `$${fmtNum(earlier.mid, 2)} <span class="meta">(${esc(fmtDate(earlier.t))})</span>` : "—"}</td><td>${pct === null ? "—" : fmtPct(pct, 1, true)}</td></tr>`;
      })
      .join("")}</tbody></table></div>
    <p class="meta"><a href="#/snapshot">A fixed record of these prices, used in our price test</a></p>
  </section>`;
}

export function monitorView(route: Route): View {
  const r = release();
  if (!r) {
    return {
      title: L.title,
      crumbs: [[L.title]],
      nav: "indicators",
      html: `<h1 id="page-title" tabindex="-1">${esc(L.title)}</h1><p class="notice">${esc(L.unavailable)}</p><p><a class="btn primary" href="#/threats">The threats →</a></p>`,
    };
  }
  const ids = Object.keys(enLive.indicators).filter((id) => r.series[id]);
  const missing = r.sources.filter(s=>s.status==="failed" || s.status==="stale" || s.late || s.note);
  const stageBlocks = ORDER.map((stage) => {
    const cards = ids.filter((id) => enLive.indicators[id].stage === stage);
    const extra =
      stage === "land"
        ? `<section class="sub" aria-labelledby="rivers-title"><h3 id="rivers-title">${esc(L.riversTitle)}</h3><p>${esc(L.riversIntro)}</p>
           <p class="no-print"><button type="button" class="btn" data-live="rivers">${esc(L.liveBtn)}</button> <span class="meta" data-live-status="rivers"></span></p>
           <div data-region="rivers">${riversTable(undefined, true)}</div></section>
           <section class="sub" aria-labelledby="hay-title"><h3 id="hay-title">${esc(L.hayTitle)}</h3>${r.hay ? `<p>${esc(L.hayIntro(r.hay.year))}</p>` : ""}${hayTable()}<p><a href="#/forage">Did low July flows flag poor harvests? →</a></p></section>
           <section class="sub" aria-labelledby="alerts-title"><h3 id="alerts-title">${esc(L.alertsTitle)}</h3>
           <p class="no-print"><button type="button" class="btn" data-live="alerts">${esc(L.liveBtn)}</button> <span class="meta" data-live-status="alerts"></span></p>
           ${alertsBlock()}</section>`
        : stage === "markets"
          ? wholesaleBlock()
          : "";
    return `<section class="stage-block" id="stage-${stage}" aria-labelledby="h-${stage}">
      <h2 id="h-${stage}">${esc(S[stage][0])}</h2>
      <p class="stage-lede">${esc(S[stage][1])}</p>
      ${stage === "inputs" ? `<p class="no-print"><button type="button" class="btn" data-live="fx">${esc(L.liveBtn)}: exchange rate</button> <span class="meta" data-live-status="fx"></span></p>` : ""}
      ${cards.length ? `<div class="ind-grid">${cards.map((id) => indicatorCard(id, false, true)).join("")}</div>` : ""}
      ${extra}
    </section>`;
  }).join("");

  const html = `
    ${pageHead({ eyebrow: "Step 2 of 4", title: L.title, lede: L.intro, aside: `<h2 class="small-h">How to interpret the data</h2><p>${esc(L.intro2)}</p><p class="release-line">${badge("observed")} ${esc(L.asOf(fmtDate(r.generated_at.slice(0, 10)), r.sources_ok, r.sources_total))} <a href="#/evidence?panel=sources">${esc(L.sourcesLink)}</a></p><div class="text-links"><a href="#/?layer=hay">Hay map →</a><a href="#/?layer=flow">River map →</a></div>` })}
    ${missing.length ? `<details class="reading-note"><summary>Check coverage for ${missing.length} source${missing.length===1?"":"s"}</summary><ul>${missing.map(s=>`<li><strong>${esc(s.label)}</strong> · ${esc(s.note??"Past the expected update date")}</li>`).join("")}</ul></details>`:""}
    <div class="finder no-print">
      <label for="look">Find a reading</label>
      <input id="look" type="search" placeholder="Try milk, fuel or hay" autocomplete="off">
      <select id="by-stage" aria-label="Filter by stage"><option value="">All stages</option>${ORDER.map(s=>`<option value="${s}">${esc(S[s][0])}</option>`).join("")}</select>
      <button class="btn" id="show-all">Clear</button>
      <span role="status" id="found"></span>
    </div>
    <p class="research-link"><a href="#/validation">How reliable were past warnings? →</a></p>
    <nav class="jump" aria-label="${esc(L.jump)}"><ul>${ORDER.map((s) => `<li><a href="#stage-${s}" data-jump="stage-${s}">${esc(S[s][0])}</a></li>`).join("")}<li><a href="#chain-title" data-jump="chain-title">${esc(L.chainTitle)}</a></li></ul></nav>
    <div id="monitor-stages">${stageBlocks}</div>
    ${chainBlock()}
    <p class="meta">${esc(L.liveNote)}</p>
    <p class="next-section"><a class="btn primary" href="#/threats">Next · 3 · The threats →</a></p>`;

  return {
    title: L.title,
    crumbs: [[L.title]],
    html,
    nav: "indicators",
    mount: (root) => {
      const input = root.querySelector<HTMLInputElement>("#look")!;
      const select = root.querySelector<HTMLSelectElement>("#by-stage")!;
      const count = root.querySelector<HTMLElement>("#found")!;
      const proposed = route.params.get("item") ?? "";
      const exact = ids.includes(proposed) ? proposed : "";
      const initial = route.params.get("stage");
      if (initial && ORDER.some(k=>k===initial)) select.value = initial;
      if (exact) input.value = enLive.indicators[exact].title;
      const filter = () => {
        let matches = 0;
        const q = input.value.trim().toLowerCase();
        for (const stage of ORDER) {
          const container = root.querySelector<HTMLElement>("#stage-"+stage)!;
          const active = !select.value || select.value === stage;
          let visible = 0;
          for (const el of container.querySelectorAll<HTMLElement>(".ind-card,.sub,.wholesale")) {
            const item = el.id.replace(/^ind-/,"");
            const label = enLive.indicators[item];
            const source = r.sources.find(s=>s.id===r.series[item]?.source);
            const content = label ? [label.title, r.series[item].label, source?.owner, source?.table, label.tell].join(" ") : el.textContent;
            el.hidden = !active || (!!q && !(content ?? "").toLowerCase().includes(q));
            if (!el.hidden) visible++;
          }
          container.hidden = !visible;
          matches += visible;
        }
        root.querySelector<HTMLElement>(".jump")!.hidden = !!(q || select.value);
        const chain = root.querySelector<HTMLElement>(".chain");
        if (chain) chain.hidden = !!(q || select.value);
        count.textContent = matches ? matches + (matches === 1 ? " result" : " results") : "No match. Try another term or clear the filters.";
      };
      const changed = () => {
        filter();
        const qs = new URLSearchParams();
        if (select.value) qs.set("stage",select.value);
        if (input.value) qs.set("q",input.value);
        history.replaceState(null,"","#/indicators"+(qs.size?"?"+qs:""));
      };
      if (!exact) input.value = route.params.get("q") ?? "";
      filter();
      input.addEventListener("input",changed);
      select.addEventListener("change",changed);
      root.querySelector("#show-all")!.addEventListener("click",()=>{
        select.value = input.value = "";
        changed();
        input.focus();
      });
      root.addEventListener("click",e=>{
        const item = (e.target as HTMLElement).closest<HTMLElement>("[data-export-series]")?.dataset.exportSeries;
        if (item && ids.includes(item)) saveSeries(item);
      });
      // In-page jumps must not change the hash route.
      root.addEventListener("click", async (e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("[data-jump]");
        if (a) {
          e.preventDefault();
          const target = root.querySelector<HTMLElement>(`#${a.dataset.jump}`);
          target?.scrollIntoView();
          target?.setAttribute("tabindex", "-1");
          target?.focus({ preventScroll: true });
          return;
        }
        const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-live]");
        if (!btn) return;
        const kind = btn.dataset.live!;
        const status = root.querySelector<HTMLElement>(`[data-live-status="${kind}"]`);
        if (status) status.textContent = L.liveRunning;
        btn.disabled = true;
        const time = () => new Date().toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit" });
        try {
          if (kind === "alerts") {
            const a = await liveAlerts();
            const region = root.querySelector('[data-region="alerts"]');
            if (region) region.innerHTML = alertsList(a.alerts);
          } else if (kind === "fx") {
            const fx = await liveFx();
            if (status) status.textContent = `${fmtNum(fx.v, 4)} Canadian per US dollar on ${fmtDate(fx.t)}. `;
          } else if (kind === "rivers") {
            const stations = r.rivers?.stations ?? [];
            const results = await Promise.allSettled(stations.map((st) => liveFlow(st.station)));
            const tbody = root.querySelector('[data-region="rivers"] tbody');
            if (tbody)
              tbody.innerHTML = stations
                .map((st, i) => {
                  const res = results[i];
                  return riverRow(st, res.status === "fulfilled" ? res.value : { mean7: null, latestDay: null, failed: true });
                })
                .join("");
            if (results.every((x) => x.status === "rejected")) throw new Error("all failed");
          }
          const msg = L.liveOk(time());
          if (status) status.textContent = (kind === "fx" ? status.textContent : "") + msg;
          announce(msg);
        } catch {
          if (status) status.textContent = L.liveFail;
          announce(L.liveFail);
        } finally {
          btn.disabled = false;
        }
      });
    },
  };
}
