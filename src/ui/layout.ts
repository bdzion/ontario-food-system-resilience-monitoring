/**
 * Shared page layout: a two-column opening (title and lede on the left, a
 * short summary panel on the right) so wide screens are used fully, as on
 * the sister observatories. On narrow screens the columns stack.
 */
import { esc } from "./dom";

export function pageHead(o: { eyebrow?: string; title: string; lede: string; aside?: string; extra?: string }): string {
  return `<header class="page-head${o.aside ? "" : " solo"}">
    <div class="ph-main">
      ${o.eyebrow ? `<p class="eyebrow">${esc(o.eyebrow)}</p>` : ""}
      <h1 id="page-title" tabindex="-1">${esc(o.title)}</h1>
      <p class="lede">${esc(o.lede)}</p>
      ${o.extra ?? ""}
    </div>
    ${o.aside ? `<aside class="ph-aside">${o.aside}</aside>` : ""}
  </header>`;
}

/** A section with its heading and introduction on the left and its content on the right. */
export function split(id: string, title: string, intro: string, body: string, cls = ""): string {
  return `<section class="split ${cls}" aria-labelledby="${id}">
    <div class="split-head"><h2 id="${id}">${esc(title)}</h2>${intro}</div>
    <div class="split-body">${body}</div>
  </section>`;
}
