import { enPages } from "../lang/en-pages";
import { esc } from "./dom";
import type { Route } from "./router";

// Line illustrations share a horizon and direction of travel.
const drawings: Record<string,[string,string,string]> = {
  inputs: ["M10 40Q33 41 47 53M26 53Q38 39 70 38M52 53L43 45M24 42V25M24 32Q6 32 8 19Q21 19 24 32ZM24 26Q25 12 40 12Q40 25 24 26Z", "M59 10C53 20 50 23 50 27A9 9 0 0 0 68 27Q68 23 59 10Z", "fipi_fert_on"],
  production: ["M6 31L12 19L28 11L44 19L50 31M10 28V51H67V17Q60 4 53 17V50M53 20H67M46 27V51M19 51V33H37V51M19 33L37 51M37 33L19 51", "M24 20H32V27H24Z", "crop_hay_on"],
  handling: ["M6 51V18L25 29V18L44 29V18L63 29V51ZM51 21L52 8H60L61 28M34 51V38H48V51M34 44H48", "M12 34H18V40H12ZM23 34H29V40H23ZM53 34H59V40H53Z", "foodmfg_on"],
  trade: ["M8 42V14H48V42H28M8 42H15M48 22H60L70 34V42H66M48 42H54M55 24V34H69M48 34H9M27 44A6 6 0 1 1 15 44A6 6 0 1 1 27 44M66 44A6 6 0 1 1 54 44A6 6 0 1 1 66 44M2 21H19M4 27H15", "M31 19H40V28H31Z", "usdcad"],
  markets: ["M13 29V51H65V29M9 24L14 12H64L69 24Q63 37 57 24Q51 37 45 24Q39 37 33 24Q27 37 21 24Q15 37 9 24ZM21 24L24 12M33 24L34 12M45 24L44 12M57 24L54 12M44 51V35H56V51", "M20 35H36V44H20Z", "cpi_food_stores_on"],
  households: ["M8 31L36 9L64 31M15 26V51H57V26M45 16V10H54V23M23 51V33H35V51M64 51V43M7 51H70", "M41 32H51V41H41Z", "food_insecurity_on"],
};
export function chain(route: Route):string {
  const S = enPages.system;
  const stage = S.nodes.find(n=>route.params.get("stage")===n.id) ?? S.nodes[0];
  return `<ol class="flow-map">${S.nodes.map((n,i)=>{
    const [ink,accent] = drawings[n.id];
    return `<li class="flow-node"><a id="node-${n.id}" href="#/system?stage=${n.id}" ${stage===n?'aria-current="true"':""}>
      <svg viewBox="0 0 76 62" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">
        <path d="${ink}"/><path d="${accent}" fill="#f2bf63"/>
      </svg><span><small>0${i+1}</small> ${esc(n.name)}</span></a></li>`;
  }).join("")}</ol>
  <div class="stage-readout" aria-live="polite">
    <h3>${esc(stage.name)}</h3>
    <div><strong>${esc(S.canBreak)}</strong><p>${stage.items.map(esc).join(" · ")}</p></div>
    <div><strong>Public indicators</strong><p>${stage.ind.map(esc).join(" · ")}</p></div>
    <div class="text-links"><a href="#/indicators?item=${drawings[stage.id][2]}">Explore a reading →</a>
      <a href="#explore-title" data-jump="explore-title">See Ontario figures ↓</a></div>
  </div>`;
}
