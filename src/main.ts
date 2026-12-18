import "./styles.css";
import "./design.css";
import "./ontario.css";
import { fmtDate } from "./lib/format";
import { en } from "./lang/en";
import { RELEASE_LABEL } from "./data";
import { esc, installGlobalHandlers } from "./ui/dom";
import { parseHash, type Route } from "./ui/router";
import type { View } from "./views/types";
import { homeView } from "./views/home";
import { caseView } from "./views/case";
import { ontarioView } from "./views/ontario";
import { regionsView } from "./views/regions";
import { monitorView } from "./views/monitor";
import { snapshotView } from "./views/snapshot";
import { visionView } from "./views/vision";
import { loadRelease, release } from "./data/live";
import { enLive } from "./lang/en-live";
import { changeView } from "./views/change";
import { forageView } from "./views/forage";
import { validationView } from "./views/validation";
import { actionView } from "./views/action";
import { evidenceView } from "./views/evidence";
import { systemView } from "./views/system";
import { threatsView } from "./views/threats";
import { timelinesView } from "./views/timelines";
import { enPages } from "./lang/en-pages";

const N = enPages.nav;
const NAV: [string, string, string, number][] = [
  ["home", "#/", "Overview", 0],
  ["system", "#/system", N.system, 1],
  ["indicators", "#/indicators", N.indicators, 2],
  ["threats", "#/threats", N.threats, 3],
  ["timelines", "#/timelines", N.timelines, 4],
  ["regions", "#/regions", "Regions", 0],
  ["evidence", "#/validation", "Evidence", 0],
  ["about", "#/about", N.about, 0],
];

function viewFor(route: Route): View {
  switch (route.path[0] ?? "") {
    case "":
      return homeView(route);
    case "case":
      return caseView(route);
    case "system":
      return systemView(route);
    case "ontario":
      return ontarioView(route);
    case "threats":
      return threatsView(route);
    case "timelines":
      return timelinesView(route);
    case "regions":
      return regionsView(route);
    case "indicators":
    case "monitor":
      return monitorView(route);
    case "snapshot":
      return snapshotView(route);
    case "about":
    case "vision":
      return visionView();
    case "change":
      return changeView(route);
    case "forage":
      return forageView(route);
    case "validation":
      return validationView(route);
    case "action":
      return actionView(route);
    case "evidence":
      return evidenceView(route);
    case "partnership":
      return visionView();
    default:
      return {
        title: "Not found",
        crumbs: [["Not found"]],
        nav: "",
        html: `<h1 id="page-title" tabindex="-1">Page not found</h1><p>${esc(en.errors.notFound)}</p><p><a class="btn primary" href="#/">${esc(en.nav.home)}</a></p>`,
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
        <a class="site-name" href="#/"><svg viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="23" fill="#f7d48b"/><g fill="none" stroke="#123f3a" stroke-width="2.5"><path d="M4 28Q25 25 42 39M9 37Q23 29 45 27M14 43L27 34L35 44M25 30V13"/><path fill="#123f3a" d="M25 23Q15 23 15 16Q25 16 25 23M25 19Q36 19 36 12Q25 12 25 19M25 14Q19 10 25 6Q31 10 25 14"/></g></svg><span>${esc(en.lab.short)}<span class="site-sub">${esc(enLive.brand)}</span></span></a>
        <a class="edition" href="#/evidence?panel=sources" id="edition">Sources and dates</a>
        <button id="menu" aria-controls="navigation" aria-expanded="false" type="button">Menu</button>
        <nav id="navigation" class="site-nav" aria-label="${esc(en.nav.label)}"><ul>${NAV.map(([k, href, label, n]) => `<li><a href="${href}" data-nav="${k}">${n ? `<span class="nav-n" aria-hidden="true">${n}</span>` : ""}${esc(label)}</a></li>`).join("")}</ul></nav>
      </div>
    </header>
    <div class="print-head"><strong>${esc(en.lab.full)}</strong><br>${esc(en.lab.status)}</div>
    <main id="main" tabindex="-1"></main>
    <footer class="site-foot">
      <nav class="foot-map" aria-label="Research tools">
        <a href="#/regions">Ontario regions</a><a href="#/validation">Past warnings</a>
        <a href="#/action">Early action</a><a href="#/evidence?panel=sources">Data and methods</a>
        <a href="#/about">About the Lab</a>
      </nav>
      <p>${esc(en.foot.note)}</p>
      <p>${esc(en.foot.release(RELEASE_LABEL))} ${esc(en.foot.contact)} <a href="mailto:${esc(en.foot.email)}">${esc(en.foot.email)}</a></p>
    </footer>
    <div id="status" class="sr-only" role="status" aria-live="polite"></div>`;
}

let current: View | null = null;
let pageKey = "__initial__";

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
  const samePage = rerender || (key === pageKey && !(route.path[0] === "evidence" && route.params.has("panel")));
  const token = samePage ? focusToken() : null;
  const scroll = window.scrollY;

  const daily = release();
  document.getElementById("edition")!.innerHTML = daily
    ? `<span>Data check · ${fmtDate(daily.generated_at.slice(0,10))} UTC</span><strong>${daily.sources_ok} of ${daily.sources_total} sources responded ↗</strong>`
    : "Sources and dates →";
  current = viewFor(route);
  document.title = `${current.title} · ${en.lab.short}`;
  document.querySelectorAll<HTMLAnchorElement>("[data-nav]").forEach((a) => {
    if (a.dataset.nav === current!.nav) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const main = document.getElementById("main")!;
  const fresh = main.cloneNode(false) as HTMLElement;
  fresh.dataset.view = route.path[0] || "home";
  fresh.innerHTML = current.html;
  main.replaceWith(fresh);
  current.mount?.(fresh, route);

  if (samePage) {
    window.scrollTo(0, scroll);
    const el = token ? fresh.querySelector<HTMLElement>(token) : null;
    el?.focus({ preventScroll: true });
  } else {
    window.scrollTo(0, 0);
    if (pageKey !== "__initial__" && !(route.path[0]==="evidence" && route.params.has("panel"))) document.getElementById("page-title")?.focus({ preventScroll: true });
  }
  pageKey = key;
}

function init(): void {
  shell();
  installGlobalHandlers();
  const menu = document.querySelector<HTMLButtonElement>("#menu")!;
  const toggle = (open: boolean) => {
    menu.setAttribute("aria-expanded",String(open));
    menu.textContent = open ? "Close" : "Menu";
  };
  menu.addEventListener("click",()=>toggle(menu.getAttribute("aria-expanded")!=="true"));
  document.querySelector(".site-head")!.addEventListener("click",e=>{
    if((e.target as Element).closest("a")) toggle(false);
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape" && menu.getAttribute("aria-expanded")==="true"){
      toggle(false); menu.focus();
    }
  });
  window.addEventListener("hashchange", () => render());
  window.addEventListener("ofl:rerender", () => render(true));
  // The daily release is read once. Pages render as soon as it arrives, or
  // without it after a short wait, so a meeting without internet still works.
  void loadRelease().then(() => render());
}

init();
