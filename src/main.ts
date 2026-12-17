import "./styles.css";
import { en } from "./lang/en";
import { RELEASE_LABEL } from "./data";
import { announce, esc, installGlobalHandlers } from "./ui/dom";
import { parseHash, type Route } from "./ui/router";
import type { View } from "./views/types";
import { homeView } from "./views/home";
import { caseView } from "./views/case";
import { ontarioView } from "./views/ontario";
import { regionsView } from "./views/regions";
import { monitorView } from "./views/monitor";
import { snapshotView } from "./views/snapshot";
import { visionView } from "./views/vision";
import { loadRelease } from "./data/live";
import { enLive } from "./lang/en-live";
import { changeView } from "./views/change";
import { evidenceView } from "./views/evidence";
import { partnershipView } from "./views/partnership";

const NAV: [string, string, string][] = [
  ["home", "#/", en.nav.home],
  ["monitor", "#/monitor", en.nav.monitor],
  ["decide", "#/case/forage", en.nav.decide],
  ["ontario", "#/ontario", en.nav.ontario],
  ["vision", "#/vision", en.nav.vision],
  ["evidence", "#/evidence", en.nav.evidence],
  ["partnership", "#/partnership", en.nav.partnership],
];

function viewFor(route: Route): View {
  switch (route.path[0] ?? "") {
    case "":
      return homeView();
    case "case":
      return caseView(route);
    case "ontario":
      return ontarioView(route);
    case "regions":
      return regionsView(route);
    case "monitor":
      return monitorView();
    case "snapshot":
      return snapshotView(route);
    case "vision":
      return visionView();
    case "change":
      return changeView(route);
    case "evidence":
      return evidenceView(route);
    case "partnership":
      return partnershipView();
    default:
      return {
        title: "Not found",
        crumbs: [["Not found"]],
        nav: "",
        html: `<h1 id="page-title" tabindex="-1">Page not found</h1><p>${esc(en.errors.notFound)}</p><p><a class="btn primary" href="#/case/forage">${esc(en.nav.decide)}</a></p>`,
      };
  }
}

function shell(): void {
  document.documentElement.lang = en.lang;
  const app = document.getElementById("app")!;
  app.innerHTML = `
    <a class="skip" href="#main">${esc(en.nav.skip)}</a>
    <header>
      <div class="site-head">
        <a class="site-name" href="#/">${esc(en.lab.short)}<span class="site-sub">${esc(enLive.brand)}</span></a>
        <nav class="site-nav" aria-label="${esc(en.nav.label)}"><ul>${NAV.map(([k, href, label]) => `<li><a href="${href}" data-nav="${k}"${k === "decide" ? ' class="nav-primary"' : ""}>${esc(label)}</a></li>`).join("")}</ul></nav>
      </div>
      <p class="proto">${esc(en.lab.status)}</p>
    </header>
    <div class="print-head"><strong>${esc(en.lab.full)}</strong><br>${esc(en.lab.status)}</div>
    <div class="crumb-bar">
      <nav aria-label="${esc(en.nav.youAreHere)}"><ol class="crumbs" id="crumbs"></ol></nav>
      <div class="page-actions">
        <button type="button" class="linkish" data-page="back">← ${esc(en.nav.back)}</button>
        <button type="button" class="linkish" data-page="reset">${esc(en.nav.reset)}</button>
        <button type="button" class="linkish" data-page="print">${esc(en.nav.print)}</button>
      </div>
    </div>
    <main id="main" tabindex="-1"></main>
    <footer class="site-foot">
      <p>${esc(en.foot.note)}</p>
      <p>${esc(en.foot.release(RELEASE_LABEL))} ${esc(en.foot.contact)} <a href="mailto:${esc(en.foot.email)}">${esc(en.foot.email)}</a></p>
    </footer>
    <div id="status" class="sr-only" role="status" aria-live="polite"></div>`;
}

let current: View | null = null;
let pageKey = "";

function keyOf(route: Route): string {
  return route.path.join("/") + (route.path[0] === "case" ? `#${route.params.get("step") ?? "1"}` : "");
}

/** Remember the focused control so a re-render can put focus back on its replacement. */
function focusToken(): string | null {
  const a = document.activeElement as HTMLElement | null;
  if (!a || a === document.body) return null;
  if (a.id) return `#${CSS.escape(a.id)}`;
  const name = a.getAttribute("name");
  if (name && (a as HTMLInputElement).value !== undefined) return `[name="${CSS.escape(name)}"][value="${CSS.escape((a as HTMLInputElement).value)}"]`;
  for (const attr of ["data-act", "data-shift", "data-date", "data-next-measure", "data-filter", "data-hold", "data-src", "data-dl"]) {
    const v = a.getAttribute(attr);
    if (v !== null) return `[${attr}="${CSS.escape(v)}"]`;
  }
  const href = a.getAttribute("href");
  if (href) return `[href="${CSS.escape(href)}"]`;
  return null;
}

function render(rerender = false): void {
  const route = parseHash();
  const key = keyOf(route);
  const samePage = rerender || key === pageKey;
  const token = samePage ? focusToken() : null;
  const scroll = window.scrollY;

  current = viewFor(route);
  document.title = `${current.title} · ${en.lab.short}`;
  document.querySelectorAll<HTMLAnchorElement>("[data-nav]").forEach((a) => {
    if (a.dataset.nav === current!.nav) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const crumbs = document.getElementById("crumbs")!;
  const trail: [string, string?][] = [[en.nav.home, "#/"], ...current.crumbs];
  crumbs.innerHTML = trail
    .map(([label, href], i) => (i === trail.length - 1 ? `<li><span aria-current="location">${esc(label)}</span></li>` : `<li><a href="${esc(href ?? "#/")}">${esc(label)}</a></li>`))
    .join("");

  const main = document.getElementById("main")!;
  const fresh = main.cloneNode(false) as HTMLElement;
  fresh.innerHTML = current.html;
  main.replaceWith(fresh);
  current.mount?.(fresh, route);

  if (samePage) {
    window.scrollTo(0, scroll);
    const el = token ? fresh.querySelector<HTMLElement>(token) : null;
    el?.focus({ preventScroll: true });
  } else {
    window.scrollTo(0, 0);
    if (pageKey) document.getElementById("page-title")?.focus({ preventScroll: true });
  }
  pageKey = key;
}

function init(): void {
  shell();
  installGlobalHandlers();
  document.querySelector(".page-actions")!.addEventListener("click", (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>("[data-page]")?.dataset.page;
    if (act === "back") history.back();
    else if (act === "print") window.print();
    else if (act === "reset") {
      if (current?.reset) current.reset();
      else location.hash = location.hash.split("?")[0] || "#/";
      announce(en.nav.resetDone);
    }
  });
  window.addEventListener("hashchange", () => render());
  window.addEventListener("ofl:rerender", () => render(true));
  // The daily release is read once. Pages render as soon as it arrives, or
  // without it after a short wait, so a meeting without internet still works.
  void loadRelease().then(() => render());
}

init();
