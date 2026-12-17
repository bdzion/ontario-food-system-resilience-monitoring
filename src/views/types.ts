import type { Route } from "../ui/router";

export interface View {
  /** Document title fragment. */
  title: string;
  /** Breadcrumb trail after Home: [label, href or undefined for the current page]. */
  crumbs: [string, string?][];
  html: string;
  /** Attach event handlers after the HTML is in the page. */
  mount?: (root: HTMLElement, route: Route) => void;
  /** Return this page to its starting state. */
  reset?: () => void;
  /** Which top-level navigation item is current. */
  nav: string;
}
