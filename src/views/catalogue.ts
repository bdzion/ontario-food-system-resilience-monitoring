import { en } from "../lang/en";
import { registry } from "../data";
import { esc, panel } from "../ui/dom";
import { catalogue } from "./snapshot";

const M = en.monitor;
const filters = { q: "", d: "", a: "", dq: "" };

/** Searchable catalogue of the 50 candidate measures, with its own event wiring. */
export function catalogueSection(title: string, intro: string): string {
  const reg = registry();
  const domains = [...new Set(reg.map((r) => r.domain))].sort();
  const opt = (v: string, label: string, sel: string) => `<option value="${esc(v)}"${v === sel ? " selected" : ""}>${esc(label)}</option>`;
  return `<section class="catalogue-box" aria-labelledby="cat-title">
    <h2 id="cat-title">${esc(title)}</h2>
    <p>${esc(intro)}</p>
    <details class="table-alt cat-details"><summary>Show the 50 measures and filters</summary>
    <div class="filters">
      <label>${esc(M.search)} <input type="search" data-filter="q" value="${esc(filters.q)}"></label>
      <label>${esc(M.domain)} <select data-filter="d">${opt("", M.all, filters.d)}${domains.map((d) => opt(d, d, filters.d)).join("")}</select></label>
      <label>${esc(M.availability)} <select data-filter="a">${opt("", M.all, filters.a)}${Object.keys(M.status).map((a) => opt(a, M.status[a], filters.a)).join("")}</select></label>
      <label>${esc(M.decisionSearch)} <input type="search" data-filter="dq" value="${esc(filters.dq)}"></label>
    </div>
    <div data-region="catalogue">${panel("catalogue", () => catalogue(reg, filters))}</div>
    </details>
  </section>`;
}

export function mountCatalogue(root: HTMLElement): void {
  const reg = registry();
  root.addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    const key = el.dataset.filter as keyof typeof filters | undefined;
    if (!key) return;
    filters[key] = el.value;
    const region = root.querySelector('[data-region="catalogue"]');
    if (region) region.innerHTML = catalogue(reg, filters);
  });
}
