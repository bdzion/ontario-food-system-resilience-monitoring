/**
 * Typed access to the frozen evidence release in /data.
 *
 * Files are bundled at build time, so the site works with every external
 * call blocked. Each loader is separate: if one file fails to parse, only the
 * panels that use it show an error, and the rest of the site stays usable.
 */
import scenariosJson from "../../data/scenarios.json";
import sourcesJson from "../../data/sources.json";
import quoteMetaJson from "../../data/quote_metadata.json";
import baselineCsv from "../../data/ontario_baseline.csv?raw";
import regionsCsv from "../../data/regional_profiles.csv?raw";
import registryCsv from "../../data/indicator_registry.csv?raw";
import quotesCsv from "../../data/toronto_quotes.csv?raw";
import screenCsv from "../../data/price_screen.csv?raw";
import triplesCsv from "../../data/price_triples.csv?raw";
import weeklyCsv from "../../data/weekly_quotes.csv?raw";
import { parseCsv } from "../lib/csv";
import { readQuotes, weeks, triples, type Quote, type Week, type Triple, type RowProblem } from "../lib/prices";

/** Date of the reviewed evidence release. Never replaced by the build date. */
export const RELEASE = "2026-12-17";
export const RELEASE_LABEL = "December 17, 2026";

export interface Source {
  id: number;
  owner: string;
  title: string;
  locator: string;
  url: string;
  reviewed: string;
}

export interface EvidenceItem {
  available_from: string;
  source_id: number;
  geography: string;
  observed: string;
  limit: string;
}

export interface Scenario {
  id: "forage" | "produce" | "grain" | "dairy" | "north";
  title: string;
  place: string;
  owner: string;
  question: string;
  evidence: EvidenceItem[];
  model: "daily_stock" | "deadline";
  unit: string;
  days?: number;
  stock?: number;
  daily_need?: number;
  demand?: number;
  regular?: number;
  due_day?: number;
  backup: number;
  early_day: number;
  late_day: number;
  verify: string;
  water?: { unit: string; stock: null; daily_need: null; backup: null; arrival_day: null; status: string };
  constraint: string;
  structural: string;
  limit: string;
  sources: number[];
  status: string;
}

export interface BaselineRow {
  id: string;
  description: string;
  period: string;
  operator: "gt" | "approx" | "eq" | "derived";
  value: number;
  unit: string;
  source_id: number;
  interpretation: string;
}

export interface RegionRow {
  profile: string;
  census_year: string;
  farms: number;
  farm_area_acres: number;
  cropland_acres: number;
  profile_url: string;
  proposed_topic: string;
  research_question: string;
  corn_year: string;
  corn_release_as_of: string;
  insured_customers: number | null;
  insured_acres: number | null;
  corn_bu_per_acre: number | null;
  average_farm_yield_bu_per_acre: number | null;
  yield_pct_of_afy: number | null;
  fully_reported_pct: number | null;
  corn_source_id: number;
  scope: string;
}

export interface Indicator {
  id: string;
  domain: string;
  indicator: string;
  unit_and_definition: string;
  geography: string;
  target_cadence: string;
  evidence: string;
  source_ids: number[];
  decision_and_caveat: string;
}

export interface QuoteSeriesMeta {
  label: string;
  commodity: string;
  variety: string;
  grade: string;
  country: string;
  province: string;
  package: string;
  market: string;
}

const num = (s: string): number | null => (s.trim() === "" ? null : Number(s));

export const scenarios = (): Scenario[] => (scenariosJson as { cases: Scenario[] }).cases;
export const scenarioMeta = () => scenariosJson as { version: string; as_of: string; clock: string; conditions: string };
export const sources = (): Source[] => sourcesJson as Source[];
export const sourceById = (id: number) => sources().find((s) => s.id === id);

export const quoteMeta = () =>
  quoteMetaJson as {
    sources: number[];
    source_snapshot_retrieved_utc: string;
    snapshot_sha256: string;
    coverage: string;
    series: Record<string, QuoteSeriesMeta>;
  };

export function baseline(text = baselineCsv): BaselineRow[] {
  return parseCsv(text).map((r) => ({
    id: r.id,
    description: r.description,
    period: r.period,
    operator: r.operator as BaselineRow["operator"],
    value: Number(r.value),
    unit: r.unit,
    source_id: Number(r.source_id),
    interpretation: r.interpretation,
  }));
}

export function regions(text = regionsCsv): RegionRow[] {
  return parseCsv(text).map((r) => ({
    profile: r.profile,
    census_year: r.census_year,
    farms: Number(r.farms),
    farm_area_acres: Number(r.farm_area_acres),
    cropland_acres: Number(r.cropland_acres),
    profile_url: r.profile_url,
    proposed_topic: r.proposed_topic,
    research_question: r.research_question,
    corn_year: r.corn_year,
    corn_release_as_of: r.corn_release_as_of,
    insured_customers: num(r.insured_customers),
    insured_acres: num(r.insured_acres),
    corn_bu_per_acre: num(r.corn_bu_per_acre),
    average_farm_yield_bu_per_acre: num(r.average_farm_yield_bu_per_acre),
    yield_pct_of_afy: num(r.yield_pct_of_afy),
    fully_reported_pct: num(r.fully_reported_pct),
    corn_source_id: Number(r.corn_source_id),
    scope: r.scope,
  }));
}

export function registry(text = registryCsv): Indicator[] {
  return parseCsv(text).map((r) => ({
    id: r.id,
    domain: r.domain,
    indicator: r.indicator,
    unit_and_definition: r.unit_and_definition,
    geography: r.geography,
    target_cadence: r.target_cadence,
    evidence: r.evidence,
    source_ids: r.source_ids
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number),
    decision_and_caveat: r.decision_and_caveat,
  }));
}

export interface MarketData {
  quotes: Quote[];
  problems: RowProblem[];
  weeks: Week[];
  triples: Triple[];
}

export function market(text = quotesCsv): MarketData {
  const { quotes, problems } = readQuotes(parseCsv(text));
  const ws = weeks(quotes);
  return { quotes, problems, weeks: ws, triples: triples(ws) };
}

/** Raw files offered for download, exactly as released. */
export const rawFiles: Record<string, string> = {
  "ontario_baseline.csv": baselineCsv,
  "regional_profiles.csv": regionsCsv,
  "indicator_registry.csv": registryCsv,
  "toronto_quotes.csv": quotesCsv,
  "weekly_quotes.csv": weeklyCsv,
  "price_triples.csv": triplesCsv,
  "price_screen.csv": screenCsv,
  "scenarios.json": JSON.stringify(scenariosJson, null, 2) + "\n",
  "sources.json": JSON.stringify(sourcesJson, null, 2) + "\n",
};
