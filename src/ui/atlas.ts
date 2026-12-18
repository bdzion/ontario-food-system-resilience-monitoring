/** Static cartography and separately dated measures. No tile or geocoder requests. */
import geo from "../../data/ontario-map.json";
import { regions } from "../data";
import { release, sourceStatus } from "../data/live";
import { en } from "../lang/en";
import { enLive } from "../lang/en-live";
import { fmtDate, fmtNum, fmtPct } from "../lib/format";
import { esc } from "./dom";
import { buildHash, type Route } from "./router";

type Division = keyof typeof geo.divisions;
type Station = keyof typeof geo.stations;
type Layer = "places" | "hay" | "flow";
// Label positions in map units. Points come from the geometry file, never these offsets.
const sites: [Division, number, number][] = [
  ["3515", 1190, 773], ["3519", 1120, 991], ["3540", 204, 886],
  ["3537", 215, 1037], ["3558", 214, 275], ["3559", -5, 709],
];
const gauges: Record<Station,[string, number, number]> = {
  "02HJ001": ["Jackson", 1180, 802], "02HL001": ["Moira", 1190, 632],
  "02GA003": ["Grand", 1140, 999], "02FF002": ["Ausable", 212, 733],
  "02GE002": ["Thames", 208, 890], "02GG003": ["Sydenham", 218, 1045],
  "02AB006": ["Kaministiquia", 206, 315],
};

interface Marker {
  id: string; label: string; name: string; coord: number[]; x: number; y: number;
  color: string; value: string; caption: string; context: string; link: string; action: string;
}
const forest = "#237462", gold = "#b56518", blue = "#286997", grey = "#738785";
const layers = { places:"Places", hay:"Hay yield", flow:"River flow" };

function markers(layer: Layer): Marker[] {
  const r = release();
  if (layer === "flow") {
    return (Object.keys(gauges) as Station[]).map(id => {
      const [label, x, y] = gauges[id];
      const st = r?.rivers?.stations.find(s=>s.station === id);
      const group = st?.class ?? "unknown";
      const held = st?.retained || sourceStatus("ON-12")?.status !== "ok";
      const name = st?.name ?? label+" · "+id;
      const color = held || st?.current_7day_m3s == null || group === "unknown" ? grey : group.includes("below") ? gold : group.includes("above") ? blue : forest;
      const value = st?.current_7day_m3s == null ? "No reading" : fmtNum(st.current_7day_m3s,3)+" m³/s";
      const caption = st?.latest_day ? (held ? "Retained · " : "")+"7 days to "+fmtDate(st.latest_day) : "Gauge "+id;
      const context = st?.current_7day_m3s == null ? "There is no seven-day mean for this station in this release."
        : `${held ? "Retained reading. " : ""}${enLive.monitor.flow[group]}. ${st.median_m3s == null ? "" : "Seasonal median "+fmtNum(st.median_m3s,3)+" m³/s."} Provisional station data.`;
      const replay = st && ["Peterborough","Thunder Bay"].includes(st.area);
      return { id, label, name, coord:geo.stations[id], x, y, color, value, caption, context,
        link:replay ? buildHash(["forage"],{area:st.area}) : "#/indicators?stage=land",
        action:replay ? "Test the July warning" : "Compare the gauges" };
    });
  }
  const profiles = regions();
  return sites.map(([id,x,y])=>{
    const { label, anchor:coord } = geo.divisions[id];
    const row = profiles.find(p=>p.profile===label)!;
    const hay = r?.hay?.counties.find(c=>c.county===label);
    const pct = hay?.pct_of_baseline;
    const crop = layer==="hay";
    const color = !crop ? forest : pct == null || sourceStatus("ON-16")?.status!=="ok" ? grey : pct<100 ? gold : forest;
    const value = crop ? pct == null ? "No estimate" : fmtPct(pct,1) : fmtNum(row.farms)+" farms";
    const caption = crop ? hay ? `${hay.year} yield vs ${hay.year-5}–${hay.year-1} mean${hay.baseline_years===5 ? "" : " ("+hay.baseline_years+" years)"}` : "Hay yield" : row.census_year+" Census of Agriculture";
    const context = crop ? pct==null ? "This release has no comparison for this area."
      : `Yield was ${fmtNum(hay!.yield)} tons per acre against a mean of ${fmtNum(hay!.baseline_yield)}. ${pct > 150 || pct < 40 ? "Unusual estimate. Check with OMAFA." : "Check feed reserves locally."}`
      : row.research_question.split(" The Otonabee")[0];
    return {id:label, label, name:label, x, y, coord, color, value, caption, context,
      link:buildHash(["regions"],{p:label}), action:"Open regional profile" };
  });
}

export function mapState(route: Route) {
  const requested = route.params.get("layer");
  const layer: Layer = route.path.length || (requested!=="hay" && requested!=="flow") ? "places" : requested;
  const items = markers(layer);
  const active = items.find(p=>p.id===route.params.get(layer==="flow" ? "gauge" : "p")) ?? items[0];
  return { layer, items, active };
}
type State = ReturnType<typeof mapState>;

function href(route: Route, params: Record<string,string>): string {
  const q = new URLSearchParams(route.params);
  q.delete("example");
  Object.entries(params).forEach(([key,v]) => v ? q.set(key,v) : q.delete(key));
  return esc(buildHash(route.path,q));
}

function provenance(layer:Layer): string {
  const id = layer==="flow" ? "ON-12" : "ON-16";
  const src = layer==="places" ? undefined : sourceStatus(id);
  const caution = !src ? "" : src.status!=="ok" ? "Last available data" : src.late ? "Update overdue" : src.note ? "Partial coverage" : "";
  return `<details class="map-note">
    <summary>Map sources &amp; coverage</summary>
    <p>Six suggested study areas and seven stations cover only part of Ontario. A point marks a gauge or an area label. Counties and watersheds have different boundaries. The colours describe observations only.</p>
    ${layer==="hay" ? "<p>OMAFA’s yield estimate is divided by the mean of available yields from the prior five years. At least three years are required. 100% means the latest yield equals that mean.</p>" : layer==="flow" ? "<p>Compare the latest seven-day mean with past flows at the same station and season. Below usual is below the 25th percentile. Above usual is above the 75th. Missing comparisons and retained readings are grey.</p>" : "<p>Each marker identifies a study area. The Census of Agriculture counts farms, without measuring their reserves. See the regional profile for the original Ontario source.</p>"}
    <p>Adapted from Statistics Canada, <a href="https://www150.statcan.gc.ca/n1/pub/92-160-g/92-160-g2021002-eng.htm">Census Division Boundary File, 2021 Census</a>. This does not constitute an endorsement by Statistics Canada of this product. Simplified Ontario MNR Lambert projection. Lakes from <a href="https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-lakes/">Natural Earth</a>. Gauge locations from <a href="https://api.weather.gc.ca/collections/hydrometric-stations?f=html">Water Survey of Canada</a>.</p>
    <p>${src ? `<a href="${esc(src.url)}">${esc(src.owner)}</a> · ` : ""}<a href="#/evidence?panel=sources">Review data sources and dates</a></p>
  </details>${caution ? `<a class="map-caution" href="#/evidence?panel=sources">${caution}</a>` : ""}`;
}

export function atlas(route:Route, state:State):string {
  const { layer, items, active } = state;
  const regional = route.path[0]==="regions";
  const select = (m:Marker)=>href(route,layer==="flow" ? {gauge:m.id} : {p:m.id});
  const key = layer==="places" ? "Six regional profiles" : layer==="hay" ? "Hay yield as a share of the previous five-year mean" : "Seven-day flow compared with the same season";
  const legend = layer==="places" ? [[forest,"Study area"]] : layer==="hay" ?
    [[gold,"Below mean"], [forest,"At or above"], [grey,"Held or missing"]] :
    [[gold,"Below usual"], [forest,"Usual"], [blue,"Above"], [grey,"Held or missing"]];
  return `<figure class="atlas" aria-label="Ontario · ${key}">
    ${regional ? "" : `<nav class="layers-nav" aria-label="Map layers">${(Object.keys(layers) as Layer[]).map(k=>`<a href="${href(route,{layer:k==="places" ? "" : k})}" ${layer===k?'aria-current="true"':""}>${layers[k]}</a>`).join("")}</nav>`}
    <div class="map-field">
      <svg class="base-map" viewBox="-250 -40 1750 1160" aria-hidden="true">
        <g fill="#c4dfe7">${Object.values(geo.lakes).map(d=>`<path d="${d}"/>`).join("")}</g>
        <g stroke="#f7faf7" stroke-width="2.8" stroke-linejoin="round" fill-rule="evenodd">${Object.values(geo.divisions).map(div=>{
          const match = layer==="flow" ? null : items.find(m=>m.id===div.label);
          return `<path fill="${match?.color ?? "#bdd6c9"}" d="${div.d}"/>`;
        }).join("")}</g>
        <text x="509" y="402" text-anchor="middle" fill="#365f56" font-size="32" letter-spacing="6">ONTARIO</text>
        ${items.map(m=>{
          const [cx,cy]=m.coord;
          return `<g stroke="${m===active ? "#193d37" : "#53776f"}" stroke-width="${m===active?5:3}">
            <path fill="none" d="M${cx} ${cy} L${m.x} ${m.y}"/>
            ${m===active ? `<circle cx="${cx}" cy="${cy}" r="30" fill="#f6c061" stroke="white"/>` : ""}
            <circle cx="${cx}" cy="${cy}" r="${layer==="flow"?14:13}" fill="${m===active && layer==="places" ? "#123f3a" : m.color}" stroke="white" stroke-width="5"/>
          </g>`;
        }).join("")}
      </svg>
      ${items.map(m=>`<button type="button" class="map-label" id="loc-${m.id.replaceAll(" ","-")}" data-locate="${select(m)}" style="left:${(m.x+250)/17.5}%;top:${(m.y+40)/11.6}%;--mark:${m.color}" aria-pressed="${m===active}" aria-label="${esc(m.name)} · ${esc(m.value)}" title="${esc(m.name)} · ${esc(m.value)}">${esc(m.label)}</button>`).join("")}
      <div class="map-fact" aria-live="polite" aria-atomic="true"><span>${esc(active.label)}</span><strong>${esc(active.value)}</strong><small>${esc(active.caption)}</small></div>
    </div>
    <figcaption><div class="map-legend">${legend.map(([color,l])=>`<span style="--mark:${color}">${l}</span>`).join("")}</div>
      ${provenance(layer)}
    </figcaption>
  </figure>`;
}

export function mapQuestion(route:Route, state:State):string {
  const { layer, active, items } = state;
  const flow = layer==="flow";
  const opts = items.map(m=>`<option value="${href(route,flow?{gauge:m.id}:{p:m.id})}" ${active===m?"selected":""}>${esc(m.name)}</option>`).join("");
  const scenario = flow ? undefined : en.regions.caseFor[active.id];
  const history = layer==="hay" && ["Peterborough","Thunder Bay"].includes(active.id);
  const tag = layer==="places" ? "Ask local partners" : layer==="hay" ? "Harvest and reserves" : "Seasonal comparison";
  return `<section class="map-question" aria-label="Selected reading">
    <label for="map-select">${flow ? "River gauge" : "Study area"}</label>
    <select id="map-select">${opts}</select>
    <p><strong>${tag}</strong> · ${esc(active.context)}</p>
    <div class="text-links"><a href="${esc(active.link)}">${active.action} →</a>${history ? `<a href="${esc(buildHash(["forage"],{area:active.id}))}">Test the July warning →</a>` : scenario?`<a href="#/timelines?c=${scenario}">Try a related scenario →</a>`:""}</div>
  </section>`;
}

export function bindAtlas(root:HTMLElement):void {
  root.querySelectorAll<HTMLButtonElement>("[data-locate]").forEach(b=>b.addEventListener("click",()=>{location.hash=b.dataset.locate!;}));
  const picker = root.querySelector<HTMLSelectElement>("#map-select");
  picker?.addEventListener("change",()=>{location.hash=picker.value;});
}
