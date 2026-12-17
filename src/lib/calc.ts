/**
 * Decision calculations for the five exercises.
 *
 * Rules (docs/DATA_NOTES.md, "Reference scenario models"):
 *  - Day 0 starts the simulation. An arrival is usable at the start of its day,
 *    before that day's need.
 *  - Serve up to the daily need, carry the rest forward, and never let a later
 *    delivery fill an earlier day.
 *  - In a deadline case, regular and backup supply count only if accepted on or
 *    before the due day. Credited service is capped at demand.
 *  - A backup that shares the failed constraint counts as zero. Unknown
 *    eligibility returns bounds with and without the backup.
 *
 * Quantities are converted to integer micro-units before any arithmetic, so a
 * threshold comparison never depends on binary floating-point rounding.
 */

export const SCALE = 1_000_000;

export type Choice = "routine" | "early" | "wait";
export const CHOICES: Choice[] = ["routine", "early", "wait"];
export type BackupStatus = "verified" | "unavailable" | "unknown";

/** Convert a decimal quantity to integer micro-units. */
export function toUnits(x: number): number {
  return Math.round(x * SCALE);
}
/** Convert integer micro-units back to a decimal quantity. */
export function fromUnits(u: number): number {
  return u / SCALE;
}

export interface DayRow {
  day: number;
  opening: number;
  arrival: number;
  demand: number;
  served: number;
  unmet: number;
  closing: number;
}

export interface DailyInputs {
  days: number;
  stock: number | null;
  dailyNeed: number | null;
  backup: number;
  arrivalDay: number | null;
}

export interface DailyResult {
  kind: "daily";
  unmet: number;
  served: number;
  demand: number;
  endStock: number;
  missedDays: number[];
  firstShortDay: number | null;
  ledger: DayRow[];
}

export interface DeadlineInputs {
  demand: number | null;
  regular: number | null;
  dueDay: number;
  backup: number;
  arrivalDay: number | null;
}

export interface DeadlineResult {
  kind: "deadline";
  demand: number;
  unmet: number;
  credited: number;
  regularCredited: number;
  backupCredited: number;
  backupOnTime: boolean;
  /** Share of demand served on time, or null when demand is zero (undefined ratio). */
  servicePct: number | null;
}

export interface Missing {
  kind: "missing";
  missing: string[];
}

export function simulateDaily(i: DailyInputs): DailyResult | Missing {
  const missing: string[] = [];
  if (i.stock === null) missing.push("stock");
  if (i.dailyNeed === null) missing.push("dailyNeed");
  if (missing.length) return { kind: "missing", missing };
  let stock = toUnits(i.stock as number);
  const need = toUnits(i.dailyNeed as number);
  const backup = toUnits(i.backup);
  const ledger: DayRow[] = [];
  const missedDays: number[] = [];
  let unmet = 0;
  let served = 0;
  let firstShortDay: number | null = null;
  for (let day = 0; day < i.days; day++) {
    const opening = stock;
    const arrival = i.arrivalDay === day ? backup : 0;
    const available = opening + arrival;
    const use = Math.min(available, need);
    const gap = need - use;
    stock = available - use;
    if (gap > 0) {
      missedDays.push(day);
      if (firstShortDay === null) firstShortDay = day;
    }
    unmet += gap;
    served += use;
    ledger.push({
      day,
      opening: fromUnits(opening),
      arrival: fromUnits(arrival),
      demand: fromUnits(need),
      served: fromUnits(use),
      unmet: fromUnits(gap),
      closing: fromUnits(stock),
    });
  }
  return {
    kind: "daily",
    unmet: fromUnits(unmet),
    served: fromUnits(served),
    demand: fromUnits(need * i.days),
    endStock: fromUnits(stock),
    missedDays,
    firstShortDay,
    ledger,
  };
}

export function simulateDeadline(i: DeadlineInputs): DeadlineResult | Missing {
  const missing: string[] = [];
  if (i.demand === null) missing.push("demand");
  if (i.regular === null) missing.push("regular");
  if (missing.length) return { kind: "missing", missing };
  const demand = toUnits(i.demand as number);
  const regular = Math.min(toUnits(i.regular as number), demand);
  const backupOnTime = i.arrivalDay !== null && i.arrivalDay <= i.dueDay;
  const backupOffered = backupOnTime ? toUnits(i.backup) : 0;
  const backupCredited = Math.min(backupOffered, demand - regular);
  const credited = regular + backupCredited;
  const unmet = Math.max(0, demand - credited);
  return {
    kind: "deadline",
    demand: fromUnits(demand),
    unmet: fromUnits(unmet),
    credited: fromUnits(credited),
    regularCredited: fromUnits(regular),
    backupCredited: fromUnits(backupCredited),
    backupOnTime,
    servicePct: demand === 0 ? null : (100 * credited) / demand,
  };
}

/** Editable numbers for one exercise. Field names follow data/scenarios.json. */
export interface CaseParams {
  model: "daily_stock" | "deadline";
  days?: number;
  stock?: number | null;
  daily_need?: number | null;
  demand?: number | null;
  regular?: number | null;
  due_day?: number;
  backup: number;
  early_day: number;
  late_day: number;
}

export function arrivalFor(p: CaseParams, choice: Choice, status: BackupStatus): number | null {
  if (choice === "routine" || status === "unavailable") return null;
  return choice === "early" ? p.early_day : p.late_day;
}

export function runOnce(p: CaseParams, arrivalDay: number | null): DailyResult | DeadlineResult | Missing {
  if (p.model === "daily_stock") {
    return simulateDaily({
      days: p.days ?? 0,
      stock: p.stock ?? null,
      dailyNeed: p.daily_need ?? null,
      backup: p.backup,
      arrivalDay,
    });
  }
  return simulateDeadline({
    demand: p.demand ?? null,
    regular: p.regular ?? null,
    dueDay: p.due_day ?? 0,
    backup: p.backup,
    arrivalDay,
  });
}

export interface ChoiceOutcome {
  choice: Choice;
  /** Result with the backup counted where the choice and status allow it. */
  result: DailyResult | DeadlineResult | Missing;
  /** For unknown eligibility: the result if the backup turns out to be unusable. */
  without?: DailyResult | DeadlineResult | Missing;
  /** Lowest and highest unmet amount; equal unless eligibility is unknown. */
  range: [number, number] | null;
}

export function compareChoices(p: CaseParams, status: BackupStatus): ChoiceOutcome[] {
  return CHOICES.map((choice) => {
    if (status === "unknown" && choice !== "routine") {
      const withB = runOnce(p, arrivalFor(p, choice, "verified"));
      const without = runOnce(p, null);
      const range =
        withB.kind === "missing" || without.kind === "missing"
          ? null
          : ([Math.min(withB.unmet, without.unmet), Math.max(withB.unmet, without.unmet)] as [number, number]);
      return { choice, result: withB, without, range };
    }
    const result = runOnce(p, arrivalFor(p, choice, status));
    return { choice, result, range: result.kind === "missing" ? null : [result.unmet, result.unmet] };
  });
}

/** Day on which stock first falls short with no extra delivery, or null if it never does. */
export function firstShortfall(p: CaseParams): number | null {
  const r = runOnce(p, null);
  return r.kind === "daily" ? r.firstShortDay : null;
}

/**
 * Last day on which an order can be confirmed and still arrive by the first
 * shortfall (daily cases) or by the due day (deadline cases). Lead time is the
 * early arrival day, because "secure now" means confirming on day 0.
 */
export function lastConfirmDay(p: CaseParams): number | null {
  const lead = p.early_day;
  const target = p.model === "daily_stock" ? firstShortfall(p) : p.due_day ?? null;
  if (target === null) return null;
  return target - lead;
}

/* ---------------- input validation ---------------- */

export interface FieldRule {
  /** Whole numbers only (days, cartons, locally defined units). */
  integer: boolean;
  /** Blank is allowed and means "unknown". */
  allowBlank: boolean;
  max?: number;
}

export type Parsed = { ok: true; value: number | null } | { ok: false; error: "number" | "negative" | "integer" | "max" | "required" };

/** Parse one text field. Legitimate zeros are kept; blanks become null only where allowed. */
export function parseField(raw: string, rule: FieldRule): Parsed {
  const text = raw.trim().replace(/,/g, "");
  if (text === "") return rule.allowBlank ? { ok: true, value: null } : { ok: false, error: "required" };
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(text)) return { ok: false, error: "number" };
  const value = Number(text);
  if (!Number.isFinite(value)) return { ok: false, error: "number" };
  if (value < 0) return { ok: false, error: "negative" };
  if (rule.integer && !Number.isInteger(value)) return { ok: false, error: "integer" };
  if (rule.max !== undefined && value > rule.max) return { ok: false, error: "max" };
  return { ok: true, value };
}

/** True when the unit of service is counted in whole items. */
export function isWholeUnit(unit: string): boolean {
  return /carton|units?\b/i.test(unit);
}

/* ---------------- early-action teaching example ---------------- */

export interface HoldInputs {
  /** Up-front, non-refundable cost in CAD. */
  cost: number;
  /** Net loss avoided if disruption occurs and the backup delivers, before the fee, CAD. */
  avoided: number;
  /** Conditional chance the backup delivers, 0–1. */
  success: number;
  /** Assumed chance of disruption, 0–1, or null when no probability is assigned. */
  disruption: number | null;
}

export interface HoldResult {
  /** Disruption probability at which the expected benefit equals the fee, or null if unreachable. */
  breakEven: number | null;
  /** Expected net benefit in CAD, or null when no probability is assigned. */
  expected: number | null;
}

export function holdValue(i: HoldInputs): HoldResult {
  const gain = i.success * i.avoided;
  let breakEven: number | null = null;
  if (gain > 0) {
    const p = i.cost / gain;
    breakEven = p <= 1 ? p : null;
  }
  const expected = i.disruption === null ? null : Math.round((i.disruption * gain - i.cost) * 100) / 100;
  return { breakEven, expected };
}
