import { market, quoteMeta } from "../data";
import { effects, floods, floodStudy, harvest, ontarioStudy, purchase } from "../lib/action";
import { fmtCad } from "../lib/format";
import { toCsv } from "../lib/csv";
import { download, esc, cite } from "../ui/dom";
import { bindPicks, figure, picker, researchNav } from "../ui/research";
import type { Route } from "../ui/router";
import type { View } from "./types";

const num = (v:number) => v.toFixed(1).replace("-","−");
const pp = (v:number) => (v>0?"+":"")+num(v);
const cropDates = harvest.map((h,i)=>[i,h.date]);
const table = "https://ero.ontario.ca/public/public_uploads/2023-08/Agricorp-AnnualReport-2022-en.pdf#page=31";
const valid = (p:URLSearchParams,key:string,list:number[],fallback:number) => {
  const n = Number(p.get(key));
  return p.has(key) && list.includes(n) ? n : fallback;
};

export function actionView(route: Route): View {
  const p = route.params;
  const amount = (key:string, fallback:number, max:number) => {
    const n = Number(p.get(key));
    return p.get(key)?.trim() && Number.isFinite(n) && n>=0 && n<=max ? n : fallback;
  };
  const later = valid(p,"later",[1,2,3],3);
  const a = harvest[0], b = harvest[later], diff = a.yieldBu-b.yieldBu;
  const group = (Object.hasOwn(floods,p.get("group")??"") ? p.get("group") : "Pooled") as keyof typeof floods;
  const estimates = effects(group);
  const meta = quoteMeta().series;
  const product = Object.hasOwn(meta,p.get("product")??"") ? p.get("product")! : "tomatoes-otv-on";
  const trigger = valid(p,"trigger",[5,10,15,20],10);
  const fee = valid(p,"fee",[0,.25,.5,1,2],.5);
  const m = market();
  const rows = purchase(m.triples,m.quotes,product,trigger,fee);
  const flags = rows.filter(x=>x.flag);
  const value = rows.reduce((sum,x)=>sum+x.net,0);
  const always = rows.reduce((sum,x)=>sum+x.gap,0);
  const gains = flags.filter(x=>x.net>0).length;
  const losses = flags.filter(x=>x.net<0).length;
  const first = estimates[0];
  const heading = "Did acting early help?";
  const html = `${researchNav("action")}
  <p class="eyebrow">Research question 02 · Anticipatory action</p>
  <h1 id="page-title" tabindex="-1">${heading}</h1>
  <p class="lede">An early warning is useful if someone can still act. Compare an Ontario harvest, a randomized trial of cash payments and a buying rule tested against historical prices.</p>
  <nav class="jump" aria-label="Types of evidence"><ul>${[["harvest","Ontario harvest"],["trial","Household outcomes"],["replay","Buying decisions"],["local","Ontario evidence gaps"]].map(([k,v])=>`<li><button class="btn" data-section="${k}">${v}</button></li>`).join("")}</ul></nav>
  <section class="study" id="harvest" tabindex="-1">
    <p class="folio">01 · Ontario · Observed comparison</p>
    <h2>Harvest wheat before quality falls</h2>
    <p>Rain can cause ripe grain to sprout in the field. Could arranging drying capacity let a farm harvest sooner? Compare the first date in the Ontario field report with a later one.</p>
    <div class="controls">${picker("later","Compare July 13 with",later,cropDates.slice(1))}</div>
    <div class="result-panel">
      <h3>Harvesting ${b.day} days earlier</h3>
      <dl class="metrics">${figure("Yield","+"+num(diff),"bushels per acre")}${figure("Test weight","+"+num(a.weight-b.weight),"pounds per bushel")}${figure("Sprouted grain",num(a.sprouts-b.sprouts),"percentage points")}</dl>
      <div class="table-wrap" tabindex="0"><table><caption>Ontario winter wheat · All reported dates</caption><thead><tr><th>Harvest</th><th>Yield (bu/ac)</th><th>Weight (lb/bu)</th><th>Sprouts</th></tr></thead>
      <tbody>${harvest.map((h,i)=>`<tr class="${i===0||i===later?"chosen":""}"><th scope="row">${h.date}</th><td>${num(h.yieldBu)}</td><td>${num(h.weight)}</td><td>${num(h.sprouts)}%</td></tr>`).join("")}</tbody></table></div>
    </div>
    <p>The earlier harvest yielded ${num(diff)} more bushels per acre in this comparison. The report provides no sample sizes or uncertainty for this table. Weather, variety and field conditions can change the result. The study did not test dryer reservations.</p>
    <div class="assumption">
      <h3>How much extra drying cost could that cover?</h3>
      <p>Illustrative prices only. Assume both harvests receive the same price and ignore any quality premium.</p>
      <div class="controls inline-cost"><label>Wheat price (CAD/bu)<input id="price" type="number" min="0" max="1000" step="any" value="${amount("price",7,1000)}"></label><label>Extra cost (CAD/acre)<input id="expense" type="number" min="0" max="100000" step="any" value="${amount("expense",15,100000)}"></label></div>
      <output id="balance" aria-live="polite"></output>
    </div>
    <p class="meta"><a href="${ontarioStudy}">OMAFA Field Crop Team, 17 July 2025, Table 1</a> · Johnson et al. (2011). Differences calculated from the published levels.</p>
    <div class="spot-actions"><a href="#/case/grain">Test the grain drying scenario →</a><button class="btn" id="harvest-file">Harvest data · CSV</button></div>
  </section>
  <section class="study" id="trial" tabindex="-1">
    <p class="folio">02 · Nepal and Bangladesh · Randomized evidence</p>
    <h2>Deliver cash closer to a flood</h2>
    <p>Researchers randomly assigned villages to earlier or later transfers of equal value. Both groups received warnings. The outcome was the share of households with an acceptable Food Consumption Score, a measure of the variety and frequency of foods eaten.</p>
    <div class="controls">${picker("group","Study sample",group,Object.keys(floods).map(k=>[k,k==="Pooled"?"Both countries":k]))}</div>
    <div class="result-panel">
      <h3>${pp(first.effect)} percentage points at the first survey</h3>
      <p>${first.low>0?"The first estimate favours earlier payment.":"The first interval includes zero, so the direction is uncertain."} Later estimates are consistent with no difference.</p>
      <p class="meta">Early minus later payments · Estimated difference and approximate 95% interval, percentage points</p>
      <div class="forest">${estimates.map(z=>`<div><strong>${z.round}</strong>
        <span class="whisker" aria-hidden="true"><i style="left:${(z.low+15)/.3}%;width:${(z.high-z.low)/.3}%"></i></span>
        <span>${pp(z.effect)} [${pp(z.low)}, ${pp(z.high)}]<small>n = ${z.n.toLocaleString("en-CA")}</small></span></div>`).join("")}
        <div aria-hidden="true"><span></span><div class="scale"><span>−15</span><span>0</span><span>+15</span></div></div></div>
      <p class="meta">The vertical line marks no difference. Positive values favour earlier payment.</p>
    </div>
    <details><summary>How timing, uncertainty and transferability affect the result</summary>
      <p>In Bangladesh, the early group received cash two days before peak flooding. In Nepal many received it after the peak. The comparison groups received transfers about one to one and a half months after the peak. Final follow-up came six months after the comparison payment in Nepal and one and a half months after it in Bangladesh.</p>
      <p>The authors pooled country estimates using inverse variance weights. Each interval here equals the reported estimate plus or minus 1.96 standard errors, using rounded coefficients. Sample sizes are observations in each round. This trial estimates the effect of timing in those settings. It cannot establish a dollar return or an Ontario effect.</p>
    </details>
    <div class="spot-actions"><a href="${floodStudy}">Christian et al. (2025), working paper, Table A11 ↗</a><button class="btn" id="trial-file">Study estimates · CSV</button></div>
  </section>
  <section class="study" id="replay" tabindex="-1">
    <p class="folio">03 · Toronto · Illustrative decision with observed prices</p>
    <h2>Buy on Monday or wait until Friday?</h2>
    <p>Suppose a buyer needs one carton every eligible week. If this week’s average asking price has risen enough by Friday, buy the next Monday and pay to hold it. Otherwise wait until the next Friday. Compare the rule with always waiting.</p>
    <div class="controls">
      ${picker("product","Ontario product",product,Object.entries(meta).map(([k,v])=>[k,v.commodity]))}
      ${picker("trigger","Weekly rise at least",trigger,[5,10,15,20].map(v=>[v,v+"%"]))}
      ${picker("fee","Assumed holding cost per carton",fee,[0,.25,.5,1,2].map(v=>[v,fmtCad(v)]))}
    </div>
    <div class="result-panel">
      <p class="folio">${esc(meta[product].label)} · ${esc(meta[product].package)}</p>
      <h3>${flags.length?fmtCad(Math.abs(value))+(Math.abs(value)<.005?" net difference":value>0?" less spent":" more spent")+" across "+rows.length+" weeks":"The rule never triggered in these weeks."}</h3>
      <p>${gains} early purchase${gains===1?"":"s"} cost less, ${losses} cost more and ${flags.length-gains-losses} broke even. The rule waited in ${rows.length-flags.length} of ${rows.length} weeks.</p>
      <dl class="metrics">${figure("Always wait","$0.00","reference")}${figure("Follow the signal",fmtCad(value),flags.length+" early purchases")}${figure("Always buy early",fmtCad(always),rows.length+" early purchases")}</dl>
      <p class="meta">Total difference in CAD relative to waiting. Positive means spending less. Negative means spending more.</p>
    </div>
    <details><summary>Check the calculation and its limits</summary>
      <p>Each early purchase contributes the following Friday’s midpoint minus Monday’s midpoint minus the holding cost. The signal uses two complete prior weeks. We require a complete outcome week, too, and include false alarms. Weeks overlap. The dates stand in for publication dates.</p>
      <p>Toronto wholesale asking ranges are neither invoices nor guaranteed offers. This exercise assumes stock is available and the fee covers all costs of carrying a carton. It cannot measure actual savings, access to food or avoided shortages. ${cite([41,42])}</p>
    </details>
    <div class="spot-actions"><a href="#/validation?signal=quotes&cut=${trigger}">Check the weekly signal →</a><button class="btn" id="purchase-file">Weekly decisions · CSV</button></div>
  </section>
  <section class="study" id="local" tabindex="-1">
    <p class="folio">04 · Ontario · What is still unknown</p>
    <h2>Did earlier support prevent feed shortages?</h2>
    <p>Agricorp reported $3 million in transported feed payments for northwestern Ontario in 2021–22. The payments helped cover feed sourcing or moving livestock during drought. The public totals cannot tell us what losses earlier delivery would have prevented.</p>
    <p><a href="${table}">Agricorp annual report, 2021–22 ↗</a> · <a href="#/forage">Test a historical forage warning →</a></p>
    <details><summary>How an Ontario evaluation could measure the benefit</summary>
      <ol><li>Agree on the warning rule before a season. Log every alert and non-alert, initial stocks, available alternatives and time to delivery.</li>
      <li>Compare similar operations facing the same shock. Record the action date, who could act, who paid and whether the backup arrived. Account for severity, size and prior reserves.</li>
      <li>Track unmet feed, days without service, distress sales and costs, including unused reservations. Report differences with uncertainty, sample size and missing cases.</li>
      <li>Check whether groups had similar prior trends and whether earlier access reflects pre-existing advantages. Without a credible comparison, report associations only.</li></ol>
    </details>
  </section>
  <a class="btn primary" href="#/timelines">Make a decision in one of five scenarios →</a>`;
  return {title:heading,nav:"evidence",crumbs:[[heading]],html,mount(root){
    bindPicks(root,"action");
    root.querySelectorAll<HTMLElement>("[data-section]").forEach(btn=>btn.addEventListener("click",()=>{
      const el=root.querySelector<HTMLElement>("#"+btn.dataset.section);
      el?.focus({preventScroll:true});
      el?.scrollIntoView();
    }));
    const price = root.querySelector<HTMLInputElement>("#price")!;
    const cost = root.querySelector<HTMLInputElement>("#expense")!;
    const balance = root.querySelector<HTMLElement>("#balance")!;
    const update = () => {
      const valid = [price,cost].every(e=>e.value!=="" && e.validity.valid);
      const gross = diff*price.valueAsNumber, net = gross-cost.valueAsNumber;
      balance.textContent = valid ? "Break-even extra cost is "+fmtCad(gross)+" per acre. After the assumed cost, the difference is "+fmtCad(net)+" per acre." : "Enter non-negative values within the fields’ limits.";
    };
    const changeCost = () => {
      update();
      const q = new URLSearchParams(location.hash.split("?")[1]??"");
      for(const el of [price,cost]){
        if(el.validity.valid && el.value!=="") q.set(el.id,el.value); else q.delete(el.id);
      }
      history.replaceState(null,"","#/action?"+q);
    };
    price.addEventListener("input",changeCost);
    cost.addEventListener("input",changeCost);
    update();
    root.querySelector("#harvest-file")!.addEventListener("click",()=>download("wheat-harvest.csv",toCsv(["date","delay_days","bu_per_acre","lb_per_bu","sprouts_pct","source"],harvest.map(h=>[h.date,h.day,h.yieldBu,h.weight,h.sprouts,ontarioStudy]))));
    root.querySelector("#trial-file")!.addEventListener("click",()=>download("cash-timing.csv",toCsv(["group","round","n","effect_pp","se_pp","low95_pp","high95_pp","source"],estimates.map(z=>[group,z.round,z.n,z.effect,z.se,z.low,z.high,floodStudy]))));
    root.querySelector("#purchase-file")!.addEventListener("click",()=>download("toronto-purchases.csv",toCsv(["product","package","decision","rise_pct","threshold","early","monday","friday","monday_cad","friday_cad","assumed_fee_cad","rule_difference_cad","always_early_difference_cad"],rows.map(z=>[product,meta[product].package,z.decision,z.change,trigger,Number(z.flag),z.start,z.end,z.early,z.late,fee,z.net,z.gap]))));
  }};
}
