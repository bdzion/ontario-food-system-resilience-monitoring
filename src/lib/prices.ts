/**
 * Toronto wholesale asking-price screen (report section 17, DATA_NOTES "Market example").
 *
 * - A complete week has exactly one record for each weekday, Monday to Friday.
 * - The weekly value is the mean of five published midpoints. Sums of five
 *   midpoints are compared directly, in integer tenths of a cent, so no
 *   rounding enters a threshold test.
 * - A signal at h% is met when 100 × centre ≥ (100 + h) × previous.
 * - The outcome is fixed: 100 × following ≥ 110 × centre.
 */

export interface Quote {
  series: string;
  date: string; // ISO yyyy-mm-dd
  low: number;
  high: number;
  mid: number;
}

export interface Week {
  series: string;
  monday: string;
  quoteDays: number;
  /** Sum of five midpoints in tenths of a cent, or null if incomplete. */
  sum: number | null;
  mean: number | null;
  complete: boolean;
  quotes: Quote[];
}

export interface Triple {
  series: string;
  centre: string;
  prev: number; // sums
  centreSum: number;
  next: number;
}

export interface ScreenCounts {
  threshold: number;
  target: number;
  n: number;
  flags: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number | null;
  recall: number | null;
  events: number;
}

const MILLI = 1000; // tenths of a cent per dollar

export function toMilli(x: number): number {
  return Math.round(x * MILLI);
}

export interface RowProblem {
  index: number;
  reason: string;
}

/** Validate and convert raw CSV rows. Bad rows are reported, not silently dropped. */
export function readQuotes(rows: Record<string, string>[]): { quotes: Quote[]; problems: RowProblem[] } {
  const quotes: Quote[] = [];
  const problems: RowProblem[] = [];
  const seen = new Set<string>();
  rows.forEach((r, index) => {
    const low = Number(r.low_cad);
    const high = Number(r.high_cad);
    const mid = Number(r.mid_cad);
    const key = `${r.series_id}|${r.date}`;
    const weekday = new Date(r.date + "T12:00:00Z").getUTCDay();
    let reason = "";
    if (!r.series_id || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) reason = "missing series or date";
    else if (![low, high, mid].every(Number.isFinite)) reason = "price is not a number";
    else if (!(low > 0 && low <= mid && mid <= high)) reason = "low, midpoint and high are out of order";
    else if (Math.abs(mid - (low + high) / 2) > 0.00501) reason = "midpoint does not match the range";
    else if (weekday === 0 || weekday === 6) reason = "weekend date";
    else if (seen.has(key)) reason = "duplicate date";
    if (reason) problems.push({ index, reason });
    else {
      seen.add(key);
      quotes.push({ series: r.series_id, date: r.date, low, high, mid });
    }
  });
  return { quotes, problems };
}

export function mondayOf(iso: string): string {
  const d = new Date(iso + "T12:00:00Z");
  const offset = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Group quotes into Monday-start weeks for each series, sorted by date. */
export function weeks(quotes: Quote[]): Week[] {
  const map = new Map<string, Week>();
  for (const q of quotes) {
    const monday = mondayOf(q.date);
    const key = `${q.series}|${monday}`;
    let w = map.get(key);
    if (!w) {
      w = { series: q.series, monday, quoteDays: 0, sum: null, mean: null, complete: false, quotes: [] };
      map.set(key, w);
    }
    w.quotes.push(q);
  }
  const out = [...map.values()];
  for (const w of out) {
    w.quotes.sort((a, b) => a.date.localeCompare(b.date));
    w.quoteDays = w.quotes.length;
    w.complete = w.quoteDays === 5;
    if (w.complete) {
      w.sum = w.quotes.reduce((s, q) => s + toMilli(q.mid), 0);
      w.mean = w.sum / 5 / MILLI;
    }
  }
  return out.sort((a, b) => a.series.localeCompare(b.series) || a.monday.localeCompare(b.monday));
}

/** Centre weeks with exactly one complete adjacent week on each side. */
export function triples(ws: Week[]): Triple[] {
  const complete = new Map(ws.filter((w) => w.complete).map((w) => [`${w.series}|${w.monday}`, w]));
  const out: Triple[] = [];
  for (const w of complete.values()) {
    const prev = complete.get(`${w.series}|${addDays(w.monday, -7)}`);
    const next = complete.get(`${w.series}|${addDays(w.monday, 7)}`);
    if (prev && next) out.push({ series: w.series, centre: w.monday, prev: prev.sum!, centreSum: w.sum!, next: next.sum! });
  }
  return out.sort((a, b) => a.series.localeCompare(b.series) || a.centre.localeCompare(b.centre));
}

export function rose(current: number, previous: number, pct: number): boolean {
  return 100 * current >= (100 + pct) * previous;
}

export function screen(ts: Triple[], threshold: number, target = 10): ScreenCounts {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const t of ts) {
    const signal = rose(t.centreSum, t.prev, threshold);
    const event = rose(t.next, t.centreSum, target);
    if (signal && event) tp++;
    else if (signal) fp++;
    else if (event) fn++;
    else tn++;
  }
  return {
    threshold,
    target,
    n: ts.length,
    flags: tp + fp,
    tp, fp, fn, tn,
    precision: tp + fp === 0 ? null : (100 * tp) / (tp + fp),
    recall: tp + fn === 0 ? null : (100 * tp) / (tp + fn),
    events: tp + fn,
  };
}

/** Latest pair of adjacent complete weeks for a series, with percentage change. */
export function latestChange(ws: Week[], series: string): { from: Week; to: Week; pct: number } | null {
  const list = ws.filter((w) => w.series === series && w.complete);
  for (let i = list.length - 1; i > 0; i--) {
    const to = list[i];
    const from = list[i - 1];
    if (addDays(from.monday, 7) === to.monday) {
      return { from, to, pct: (100 * (to.sum! - from.sum!)) / from.sum! };
    }
  }
  return null;
}
