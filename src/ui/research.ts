import { esc } from "./dom";

export function researchNav(page: "validation"|"action"|"evidence"): string {
  return `<nav class="switcher research-nav" aria-label="Evidence and methods">${[["validation","1 · Past warnings"],["action","2 · Early action"],["evidence","Sources and methods"]].map(([k,title])=>`<a href="#/${k}" ${k===page?'aria-current="page"':""}>${title}</a>`).join("")}</nav>`;
}

export function picker(id: string, label: string, value: string|number, options: (string|number)[][]) {
  return `<label>${esc(label)}<select id="${id}" name="${id}">${options.map(([key,name])=>`<option value="${esc(String(key))}"${key===value?" selected":""}>${esc(String(name))}</option>`).join("")}</select></label>`;
}

export function bindPicks(root: HTMLElement, path: string): void {
  root.querySelectorAll<HTMLSelectElement>(".controls select").forEach(s=>s.addEventListener("change",()=>{
    const params = new URLSearchParams();
    for(const el of root.querySelectorAll<HTMLSelectElement>(".controls select")){
      if(s.id === "signal" && el.id !== "signal") continue;
      params.set(el.id,el.value);
    }
    if (path === "action") root.querySelectorAll<HTMLInputElement>(".inline-cost input").forEach(el=>{
      if(el.value!=="" && el.validity.valid) params.set(el.id,el.value);
    });
    location.hash="#/"+path+"?"+params;
  }));
}

export function figure(label: string, value: string|number, note: string): string {
  return `<div><dt>${esc(label)}</dt><dd>${esc(String(value))}<span>${esc(note)}</span></dd></div>`;
}
