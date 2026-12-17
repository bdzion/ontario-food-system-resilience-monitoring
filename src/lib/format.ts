/** Display formatting. Canadian English, Canadian dollars, dates written out. */

const nf = (max: number, min = 0) => new Intl.NumberFormat("en-CA", { maximumFractionDigits: max, minimumFractionDigits: min });

export function fmtNum(x: number | null | undefined, maxDigits = 2): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return "—";
  return nf(maxDigits).format(x).replace("-", "−");
}

export function fmtCad(x: number | null | undefined, digits = 2): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return "—";
  const s = nf(digits, digits).format(Math.abs(x));
  return `${x < 0 ? "−" : ""}CAD ${s}`;
}

export function fmtPct(x: number | null | undefined, digits = 1, signed = false): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return "not defined";
  const s = nf(digits, digits).format(Math.abs(x));
  const sign = x < 0 ? "−" : signed && x > 0 ? "+" : "";
  return `${sign}${s}%`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2025-07-31" → "July 31, 2025". */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** "2025-07-31" → "Jul 31, 2025". */
export function fmtDateShort(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${SHORT[m - 1]} ${d}, ${y}`;
}

/** Operator wording for published values (DATA_NOTES: gt, approx, eq, derived). */
export function operatorWord(op: string): string {
  switch (op) {
    case "gt":
      return "more than";
    case "approx":
      return "about";
    case "derived":
      return "calculated";
    default:
      return "";
  }
}

/** One quantity with its unit, e.g. "4 tonnes of usable forage dry matter", "1 tonne …". */
export function qty(x: number | null | undefined, unit: string): string {
  const u = x === 1 ? unit.replace(/^(tonne|litre|carton|unit|day)s\b/, "$1").replace(/ order units$/, " order unit") : unit;
  return `${fmtNum(x)} ${u}`;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}
