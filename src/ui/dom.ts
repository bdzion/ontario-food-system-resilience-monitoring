/** Small rendering helpers shared by every view. No framework, no network. */
import { en } from "../lang/en";
import { sourceById } from "../data";
import { escapeHtml, fmtDate } from "../lib/format";

export const esc = escapeHtml;

/**
 * Expand {{cite:1,2}} and {{term:key}} tokens in trusted interface text.
 * Everything else is escaped.
 */
export function rich(text: string, values: Record<string, string> = {}): string {
  const parts = text.split(/(\{\{[^}]+\}\})/g);
  return parts
    .map((part) => {
      const m = part.match(/^\{\{(cite|term|v):([^}]+)\}\}$/);
      if (!m) return esc(part);
      if (m[1] === "cite") return cite(m[2].split(",").map((s) => Number(s.trim())));
      if (m[1] === "v") return values[m[2]] ?? "";
      const [key, label] = m[2].split("|");
      return term(key, label);
    })
    .join("");
}

/** Citation buttons. Each opens the source in a dialog so the reader keeps their place. */
export function cite(ids: number[]): string {
  const valid = ids.filter((id) => sourceById(id));
  if (!valid.length) return "";
  return `<span class="cites">[${valid
    .map((id) => `<button type="button" class="cite" data-source="${id}" aria-label="Source ${id}: ${esc(sourceById(id)!.title)}">${id}</button>`)
    .join(", ")}]</span>`;
}

export function term(key: string, label?: string): string {
  const t = en.terms[key];
  if (!t) return esc(label ?? key);
  return `<button type="button" class="term" data-term="${esc(key)}" aria-haspopup="dialog">${esc(label ?? t[0].toLowerCase())}</button>`;
}

export type Status = "observed" | "calculated" | "assumed" | "unknown";

/** Evidence label: always a word plus a shape, never colour alone. */
export function badge(status: Status): string {
  const shape = { observed: "●", calculated: "■", assumed: "◇", unknown: "?" }[status];
  return `<span class="badge b-${status}" title="${esc(en.labels[`${status}Help` as keyof typeof en.labels] as string)}"><span aria-hidden="true">${shape}</span> ${esc(en.labels[status])}</span>`;
}

export function legend(): string {
  const items: Status[] = ["observed", "calculated", "assumed", "unknown"];
  return `<ul class="legend">${items
    .map((s) => `<li>${badge(s)} <span>${esc(en.labels[`${s}Help` as keyof typeof en.labels] as string)}</span></li>`)
    .join("")}</ul>`;
}

/** Wrap a panel so one failure is contained and explained. */
export function panel(name: string, build: () => string): string {
  try {
    return build();
  } catch (err) {
    console.error(`Panel ${name} failed`, err);
    return `<div class="panel-error" role="alert"><p>${esc(en.evidence.panelError(name, fmtDate("2026-12-17")))}</p></div>`;
  }
}

export function download(filename: string, text: string, type = "text/csv;charset=utf-8"): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let announceTimer = 0;
export function announce(message: string): void {
  const region = document.getElementById("status");
  if (!region) return;
  window.clearTimeout(announceTimer);
  region.textContent = "";
  announceTimer = window.setTimeout(() => (region.textContent = message), 60);
}

/* ---------- dialogs for sources and definitions ---------- */

function dialog(): HTMLDialogElement {
  let d = document.getElementById("info-dialog") as HTMLDialogElement | null;
  if (!d) {
    d = document.createElement("dialog");
    d.id = "info-dialog";
    d.setAttribute("aria-labelledby", "info-title");
    document.body.appendChild(d);
    d.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("[data-close]") || e.target === d) d!.close();
    });
  }
  return d;
}

function openDialog(title: string, body: string, opener: HTMLElement): void {
  const d = dialog();
  d.innerHTML = `<div class="dialog-inner"><h2 id="info-title">${title}</h2>${body}<p><button type="button" class="btn" data-close>${esc(en.labels.close)}</button></p></div>`;
  d.addEventListener("close", () => opener.focus(), { once: true });
  if (typeof d.showModal === "function") d.showModal();
  else d.setAttribute("open", "");
  (d.querySelector("[data-close]") as HTMLElement | null)?.focus();
}

export function sourceHtml(id: number): string {
  const s = sourceById(id);
  if (!s) return "";
  return `<p class="src-owner">${esc(s.owner)}</p>
    <p><a href="${esc(s.url)}" rel="noopener noreferrer" target="_blank">${esc(s.title)}<span class="sr-only"> (opens in a new tab)</span></a></p>
    <p class="meta">${esc(s.locator)}. ${esc(en.labels.reviewed)} ${esc(fmtDate(s.reviewed))}.</p>`;
}

export function installGlobalHandlers(): void {
  document.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    // In-page jumps must not change the hash route. Pages that handle their own jumps stop the event first.
    const j = el.closest<HTMLAnchorElement>("a[data-jump]");
    if (j && !e.defaultPrevented) {
      e.preventDefault();
      const target = document.getElementById(j.dataset.jump || "");
      target?.scrollIntoView();
      target?.setAttribute("tabindex", "-1");
      target?.focus({ preventScroll: true });
      return;
    }
    const c = el.closest<HTMLElement>("button.cite");
    if (c) {
      const id = Number(c.dataset.source);
      openDialog(`${esc(en.labels.source)} ${id}`, sourceHtml(id), c);
      return;
    }
    const t = el.closest<HTMLElement>("button.term");
    if (t) {
      const def = en.terms[t.dataset.term || ""];
      if (def) openDialog(esc(def[0]), `<p>${esc(def[1])}</p>`, t);
    }
  });
}
