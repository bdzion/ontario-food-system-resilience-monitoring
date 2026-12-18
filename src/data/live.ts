/**
 * The daily data release, built by pipeline/ and published with the site.
 *
 * The site fetches ./data/latest.json from its own address. If that file is
 * missing or unreadable, every live panel says so and the frozen December 17,
 * 2026 evidence release keeps the rest of the site working.
 */

export interface Point {
  t: string;
  v: number | null;
  released?: string | null;
}

export interface Series {
  label: string;
  unit: string;
  source: string;
  freq: "daily" | "weekly" | "monthly" | "quarterly" | "annual";
  points: Point[];
  latest: Point | null;
  year_ago: Point | null;
  change_pct: number | null;
  table?: number;
}

export interface SourceStatus {
  id: string;
  label: string;
  owner: string;
  table: string;
  url: string;
  licence: string;
  frequency: string;
  expected_days: number;
  status: "ok" | "stale" | "failed";
  retrieved: string | null;
  latest_period: string | null;
  published?: string | null;
  note: string | null;
  age_days: number | null;
  late: boolean;
}

export interface JulyReading {
  year: number;
  flow: number;
  percentile: number;
  years: number;
}

export interface River {
  july?: JulyReading[];
  retained?: boolean;
  station: string;
  name: string;
  area: string;
  exercise: string | null;
  latest_day: string | null;
  current_7day_m3s: number | null;
  median_m3s: number | null;
  share_of_median_pct: number | null;
  percentile: number | null;
  class: "much_below" | "below" | "usual" | "above" | "much_above" | "unknown";
  years: number;
  first_year: number | null;
  last_year: number | null;
  recent_daily: { t: string; v: number }[];
}

export interface Alert {
  name: string;
  type: string;
  colour: string | null;
  areas: string[];
  expires: string | null;
  published: string | null;
}

export interface HayCounty {
  history?: { year: number; yield: number }[];
  county: string;
  year: number;
  yield: number | null;
  production_kt: number | null;
  harvested_acres: number | null;
  baseline_yield: number | null;
  baseline_years: number;
  pct_of_baseline: number | null;
}

export interface ObservedPair {
  seen: string;
  current: Point;
  prior: Point;
}

export interface ObservationMonth {
  month: string;
  farm_total_on?: ObservedPair;
  cpi_food_stores_on?: ObservedPair;
}

export interface Release {
  observations?: ObservationMonth[];
  schema_version: number;
  release_id: string;
  generated_at: string;
  sources_ok: number;
  sources_total: number;
  sources: SourceStatus[];
  series: Record<string, Series>;
  rivers: { retrieved: string; latest_period: string; stations: River[] } | null;
  alerts: { retrieved: string; alerts: Alert[] } | null;
  hay: { year: number; counties: HayCounty[] } | null;
  canada: {
    release_id: string;
    generated_at: string;
    sources_ok: number;
    sources_total: number;
    world_food: { label: string; unit: string; points: Point[] };
    world_fertilizer: { label: string; unit: string; points: Point[] };
    rail_freight: { label: string; unit: string; points: Point[] };
    provincial_food_inflation: { id: string; label: string; t: string; yoy: number }[];
    toronto_wholesale: { id: string; label: string; package: string; points: { t: string; lo: number; hi: number; mid: number }[] }[];
  } | null;
  global: {
    release_id: string;
    generated_at: string;
    coverage: Record<string, number>;
    feeds: { key: string; label: string; status: string; latest: string | null; frequency: string; kind: string; scope: string; url: string; credit: string }[];
  } | null;
}

let current: Release | null = null;
let loaded = false;

/** Load the release once. Resolves to null after a short wait if it cannot be read. */
export async function loadRelease(timeoutMs = 5000): Promise<Release | null> {
  if (loaded) return current;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch("./data/latest.json", { cache: "no-cache", signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as Release;
    if (json.schema_version !== 1 || !json.series) throw new Error("unexpected release format");
    current = json;
  } catch {
    current = null;
  }
  loaded = true;
  return current;
}

export const release = (): Release | null => current;

/** For tests: install a release directly. */
export function setRelease(r: Release | null): void {
  current = r;
  loaded = true;
}

export const series = (id: string): Series | undefined => current?.series[id];
export const sourceStatus = (id: string): SourceStatus | undefined => current?.sources.find((s) => s.id === id);
