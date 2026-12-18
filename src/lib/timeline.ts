/** Key days and outcomes of a worked example, for the threats and timelines pages. */
import type { Scenario } from "../data";
import { compareChoices, firstShortfall, lastConfirmDay, type CaseParams } from "./calc";

export interface Outcome {
  unmet: number;
  /** Days with a shortfall (daily-stock examples only). */
  days: number;
}

export interface Facts {
  vals: Record<string, string>;
  model: Scenario["model"];
  horizon: number;
  first: number | null;
  window: number | null;
  early: number;
  late: number;
  due: number | null;
  outcomes: { early: Outcome; wait: Outcome; fails: Outcome; routine: Outcome };
}

export function paramsOf(c: Scenario): CaseParams {
  return {
    model: c.model,
    days: c.days,
    stock: c.stock ?? null,
    daily_need: c.daily_need ?? null,
    demand: c.demand ?? null,
    regular: c.regular ?? null,
    due_day: c.due_day,
    backup: c.backup,
    early_day: c.early_day,
    late_day: c.late_day,
  };
}

const n = (x: number | null | undefined) => (x === null || x === undefined ? "—" : x.toLocaleString("en-CA"));
const dd = (x: number | null | undefined) => (x === null || x === undefined ? "—" : x === 1 ? "1 day" : `${x.toLocaleString("en-CA")} days`);

export function facts(c: Scenario): Facts {
  const p = paramsOf(c);
  const pick = (status: "verified" | "unavailable", choice: "routine" | "early" | "wait"): Outcome => {
    const r = compareChoices(p, status).find((o) => o.choice === choice)!.result;
    if (r.kind === "missing") return { unmet: NaN, days: 0 };
    return { unmet: r.unmet, days: r.kind === "daily" ? r.missedDays.length : 0 };
  };
  const first = firstShortfall(p);
  const window = lastConfirmDay(p);
  const due = c.model === "deadline" ? (c.due_day ?? null) : null;
  const horizon = c.model === "daily_stock" ? (c.days ?? 0) - 1 : Math.max(c.late_day, due ?? 0) + 1;
  return {
    model: c.model,
    horizon,
    first,
    window,
    early: c.early_day,
    late: c.late_day,
    due,
    outcomes: {
      early: pick("verified", "early"),
      wait: pick("verified", "wait"),
      routine: pick("verified", "routine"),
      fails: pick("unavailable", "early"),
    },
    vals: {
      stock: n(c.stock),
      need: n(c.daily_need),
      first: n(first),
      lead: n(c.early_day),
      window: n(window),
      early: n(c.early_day),
      late: n(c.late_day),
      demand: n(c.demand),
      regular: n(c.regular),
      due: n(due),
      backup: n(c.backup),
      firstDays: dd(first),
      leadDays: dd(c.early_day),
      windowDays: dd(window),
      dueDays: dd(due),
    },
  };
}

/** Replace {{key}} placeholders with values. */
export function fill(text: string, vals: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vals[k] ?? "");
}
