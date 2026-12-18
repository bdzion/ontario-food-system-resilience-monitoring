import { THREAT_ORDER } from "../data/links";
import type { Route } from "./router";

const names = { forage:"Livestock feed", grain:"Wet grain", produce:"Fresh produce", dairy:"Milk collection", north:"Northern freight", all:"Show all five" };

export function disruptions(page:"threats"|"timelines", route?:Route) {
  const ids = [...THREAT_ORDER,"all"] as const;
  const selected = ids.find(id=>route?.params.get("c")===id) ?? "forage";
  const choices = `<nav class="disruptions" aria-label="Choose a disruption">
    ${ids.map((id,i)=>`<a href="#/${page}?c=${id}" id="pick-${id}" ${id===selected?'aria-current="true"':""}>${id==="all"?"":`<span aria-hidden="true">0${i+1}</span>`} ${names[id]}</a>`).join("")}
  </nav>`;
  const visible = (id:string)=>selected==="all" || id===selected;
  const otherPage = page==="threats" ? "timelines" : "threats";
  return { choices, visible, related:`#/${otherPage}?c=${selected}` };
}
