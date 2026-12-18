/**
 * Hash router. Routes look like #/case/forage?step=3&date=2025-07-31.
 * Hash routes work under any GitHub Pages project path and survive a reload.
 * Only non-sensitive selections go in the URL: numbers for invented inputs,
 * dates, products and choices. Notes stay on the device.
 */
export interface Route {
  path: string[];
  params: URLSearchParams;
}

export function parseHash(hash = location.hash): Route {
  const raw = hash.replace(/^#\/?/, "");
  const [p, q = ""] = raw.split("?");
  const path = p.split("/").filter(Boolean).map((part) => {
    try { return decodeURIComponent(part); } catch { return ""; }
  });
  return { path, params: new URLSearchParams(q) };
}

export function buildHash(path: string[], params?: URLSearchParams | Record<string, string | number | null | undefined>): string {
  const sp = new URLSearchParams();
  if (params instanceof URLSearchParams) params.forEach((v, k) => sp.set(k, v));
  else if (params) for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== "") sp.set(k, String(v));
  const q = sp.toString();
  return `#/${path.map(encodeURIComponent).join("/")}${q ? `?${q}` : ""}`;
}

/** Move to a new history entry (Back and Forward will work). */
export function go(path: string[], params?: Record<string, string | number | null | undefined>): void {
  location.hash = buildHash(path, params);
}

/** Update the URL in place without adding history or re-rendering. */
export function replaceParams(path: string[], params: Record<string, string | number | null | undefined>): void {
  history.replaceState(history.state, "", buildHash(path, params));
}
