import { scenarios, type Scenario } from "../data";
import { THREAT_ORDER } from "../data/links";
import { series, sourceStatus } from "../data/live";
import { en } from "../lang/en";
import { enLive } from "../lang/en-live";
import { changeText, periodText } from "../lib/indicators";
import { facts } from "../lib/timeline";
import { esc } from "./dom";
import { buildHash, type Route } from "./router";

type Topic = Scenario["id"];
const examples: Record<Topic, [string,string,string,string]> = {
  forage: ["Livestock feed", "fipi_feed_on", "A producer checks usable hay, daily feed needs and a carrier’s earliest delivery.", "Can the next load of hay reach the farm before its reserves run out?"],
  grain: ["Wet grain", "diesel_tor", "An elevator manager checks drying capacity, fuel stocks and space at another site.", "Which elevator could take wet corn before it spoils?"],
  produce: ["Fresh produce", "cpi_fresh_veg_on", "A buyer verifies the unfilled order, a second packer’s stock and the delivery slot.", "Can a public buyer cover an order before the kitchen needs it?"],
  dairy: ["Milk collection", "milk_on", "A dispatcher confirms space at an approved plant and checks tanker availability.", "Can the remaining milk reach a second plant in time?"],
  north: ["Northern freight", "gasoline_tb", "A community’s designated buyer checks local reserves and the next agreed freight window.", "Would another shipment reach the community before stocks run low?"],
};

/** Public series give context only. All clocks and outcomes come from the worked cases. */
export function brief(route:Route, preferred?:string):string {
  const selection = route.params.get("example") ?? preferred;
  const id = THREAT_ORDER.find(k=>k===selection) ?? "forage";
  const c = scenarios().find(s=>s.id===id)!;
  const [,indicator,check,question] = examples[id];
  const reading = series(indicator);
  const src = reading && sourceStatus(reading.source);
  const foot = src?.status==="stale" ? "Retained · " : src?.late ? "Update overdue · " : src?.note ? "Partial · " : "";
  const observed = reading?.latest && reading.change_pct != null
    ? `${foot}${periodText(reading.freq,reading.latest.t)} · ${changeText(reading.change_pct)}`
    : "No recent comparison available";
  const f = facts(c);
  const unit = en.cases[id].unitShort;
  const limit = f.first ?? f.due;
  const quantity = (n:number)=>n.toLocaleString("en-CA")+" "+unit;
  const paths = [["early","Act early"],["wait","Wait"],["fails","Backup fails"]] as const;
  const worst = Math.max(1,...paths.map(([k])=>f.outcomes[k].unmet));
  const premise = c.model==="daily_stock" ? `${quantity(c.stock!)} in reserve, ${c.daily_need} ${c.daily_need===1 && unit==="tonnes" ? "tonne" : unit} used per day`
    : `${quantity(c.regular!)} available for an order of ${quantity(c.demand!)}`;
  return `<section class="decision-demo" aria-labelledby="brief-title">
    <div class="brief-head">
      <div><p class="eyebrow">Early action · Worked example</p>
        <h2 id="brief-title">What could OMAFA see in time?</h2></div>
      <label>Explore a disruption
        <select id="example">${THREAT_ORDER.map(k=>{
          const q=new URLSearchParams(route.params);
          q.set("example",k);
          return `<option value="${esc(buildHash(route.path,q))}" ${id===k?"selected":""}>${examples[k][0]}</option>`;
        }).join("")}</select>
      </label>
    </div>
    <div class="brief-body" data-example="${id}" aria-live="polite" aria-atomic="true">
      <h3>${esc(question)}</h3>
      <ol class="decision-flow">
        <li><strong>Public reading</strong>
          <a href="#/indicators?item=${indicator}">${esc(enLive.indicators[indicator].title)} →</a>
          <p>${esc(observed)}</p></li>
        <li><strong>Local check needed</strong><p>${esc(check)}</p></li>
        <li><strong>Illustrative deadline</strong>
          <b>${f.window==null ? "Unknown" : f.window < 0 ? "Already too late" : f.window === 0 ? "Confirm today" : "Confirm by day "+f.window}</b>
          <p>${f.vals.leadDays} to arrange the backup. ${c.model==="daily_stock" ? "First gap without it" : "Order due"} on day ${limit}.</p></li>
      </ol>
      <div class="estimate">
        <div><strong>Assumptions</strong><p>${esc(premise)}. The backup adds ${quantity(c.backup)} on day ${f.early} if arranged now or day ${f.late} if delayed.</p>
        <p class="meta">These quantities and dates are invented. The public reading provides context only.</p></div>
        <div class="comparison"><strong>Shortfall in this example</strong>
          ${paths.map(([k,title])=>{
            const n=f.outcomes[k].unmet;
            return `<div class="demo-bar ${k}"><span>${title}</span><i aria-hidden="true"><i style="width:${100*n/worst}%"></i></i><b>${n===0 ? "None" : quantity(n)}</b></div>`;
          }).join("")}</div>
      </div>
      <div class="text-links"><a href="#/timelines?c=${id}">Change the arrival day →</a><a href="#/case/${id}?step=4">Make the call →</a><a href="#/action">What does the evidence show? →</a></div>
    </div>
  </section>`;
}

export function bindBrief(root:HTMLElement):void {
  const select = root.querySelector<HTMLSelectElement>("#example");
  select?.addEventListener("change",()=>{location.hash=select.value;});
}
