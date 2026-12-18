/** Plain-language formatting for live readings: value, period, change and age. */
import { fmtDate, fmtNum } from "./format";
import type { Series } from "../data/live";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The period a value describes, in words. */
export function periodText(freq: Series["freq"], t: string, id = ""): string {
  const [y, m] = t.split("-").map(Number);
  if (id === "cattle_jan_on") return `January 1, ${y}`;
  if (id === "cattle_jul_on") return `July 1, ${y}`;
  switch (freq) {
    case "monthly":
      return `${MONTHS[m - 1]} ${y}`;
    case "quarterly": {
      const q = Math.floor((m - 1) / 3);
      return `${["January–March", "April–June", "July–September", "October–December"][q]} ${y}`;
    }
    case "annual":
      return String(y);
    case "weekly":
      return `week ending ${fmtDate(t)}`;
    default:
      return fmtDate(t);
  }
}

/** A value with its unit, written the way a reader would say it. */
export function valueText(v: number | null | undefined, unit: string): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "not published";
  switch (unit) {
    case "thousands of dollars":
      return v >= 1e6 ? `$${fmtNum(v / 1e6, 2)} billion` : `$${fmtNum(v / 1e3, 1)} million`;
    case "tonnes":
      return v >= 1e6 ? `${fmtNum(v / 1e6, 2)} million tonnes` : `${fmtNum(v, 0)} tonnes`;
    case "thousands of head":
      return v >= 1000 ? `${fmtNum(v / 1000, 2)} million head` : `${fmtNum(v * 1000, 0)} head`;
    case "kilolitres":
      return `${fmtNum(v / 1000, 0)} million litres`;
    case "thousands of people":
      return `${fmtNum(v * 1000, 0)} people`;
    case "percent":
      return `${fmtNum(v, 1)}%`;
    case "cents per litre":
      return `${fmtNum(v, 1)}¢ per litre`;
    case "dollars per bushel":
      return `$${fmtNum(v, 2)} per bushel`;
    case "dollars per hundredweight, live":
      return `$${fmtNum(v, 2)} per hundredweight (live)`;
    case "dollars per 100 kg, dressed":
      return `$${fmtNum(v, 2)} per 100 kg (dressed)`;
    case "CAD":
      return `${fmtNum(v, 2)}`;
    case "CAD per USD":
      return `$${fmtNum(v, 4)} Canadian per US dollar`;
    default:
      if (unit.startsWith("index")) return `${fmtNum(v, 1)} (index, ${unit.split(", ")[1] ?? "base year"})`;
      return `${fmtNum(v, 2)} ${unit}`;
  }
}

/** "up 1.7% from a year earlier" — words, not colour, carry direction. */
export function changeText(pct: number | null | undefined, yearAgoT?: string | null, freq?: Series["freq"]): string {
  if (pct === null || pct === undefined) return "no comparison with a year earlier";
  const when = yearAgoT && freq ? ` from ${periodText(freq, yearAgoT)}` : " from a year earlier";
  if (Math.abs(pct) < 0.05) return `unchanged${when}`;
  return `${pct > 0 ? "up" : "down"} ${fmtNum(Math.abs(pct), 1)}%${when}`;
}

export function direction(pct: number | null | undefined): "up" | "down" | "flat" | "none" {
  if (pct === null || pct === undefined) return "none";
  if (Math.abs(pct) < 0.05) return "flat";
  return pct > 0 ? "up" : "down";
}

/** "published 46 days ago" style wording for a source's age. */
export function ageText(days: number | null | undefined): string {
  if (days === null || days === undefined) return "age unknown";
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 60) return `${days} days ago`;
  if (days < 730) return `about ${Math.round(days / 30)} months ago`;
  return `about ${Math.round(days / 365)} years ago`;
}

/** Inline SVG sparkline of valid points. Decorative: the card states the numbers in words. */
export function sparkline(points: { t: string; v: number | null }[], w = 160, h = 36): string {
  const pts = points.flatMap((p,i) => p.v === null ? [] : [{v:p.v,i}]);
  if (pts.length < 2) return "";
  const vs = pts.map((p) => p.v);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const x = (i: number) => 2 + ((w - 4) * i) / (points.length - 1);
  const y = (v: number) => (hi === lo ? h / 2 : 2 + ((h - 4) * (hi - v)) / (hi - lo));
  const d = pts.map((p, i) => `${i && pts[i-1].i+1===p.i ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const last = pts.length - 1;
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" focusable="false"><path d="${d}"/><circle cx="${x(pts[last].i).toFixed(1)}" cy="${y(pts[last].v).toFixed(1)}" r="2.6"/></svg>`;
}
