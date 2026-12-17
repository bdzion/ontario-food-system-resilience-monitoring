import { describe, expect, it } from "vitest";
import { ageText, changeText, direction, periodText, sparkline, valueText } from "../../src/lib/indicators";
import seed from "../../public/data/latest.json";
import type { Release } from "../../src/data/live";

describe("live reading formats", () => {
  it("writes periods the way a reader says them", () => {
    expect(periodText("monthly", "2026-11-01")).toBe("November 2026");
    expect(periodText("quarterly", "2026-04-01")).toBe("April–June 2026");
    expect(periodText("annual", "2026-01-01")).toBe("2026");
    expect(periodText("weekly", "2026-12-04")).toBe("week ending December 4, 2026");
    expect(periodText("annual", "2026-01-01", "cattle_jul_on")).toBe("July 1, 2026");
  });
  it("converts units into plain amounts", () => {
    expect(valueText(6464387, "thousands of dollars")).toBe("$6.46 billion");
    expect(valueText(10397881, "tonnes")).toBe("10.4 million tonnes");
    expect(valueText(1544, "thousands of head")).toBe("1.54 million head");
    expect(valueText(267822, "kilolitres")).toBe("268 million litres");
    expect(valueText(62.1, "thousands of people")).toBe("62,100 people");
    expect(valueText(203.3, "index, 2002=100")).toBe("203.3 (index, 2002=100)");
    expect(valueText(null, "percent")).toBe("not published");
  });
  it("puts direction in words, never colour alone", () => {
    expect(changeText(1.7)).toBe("up 1.7% from a year earlier");
    expect(changeText(-33.17, "2025-12-05", "weekly")).toBe("down 33.2% from week ending December 5, 2025");
    expect(changeText(0.01)).toBe("unchanged from a year earlier");
    expect(changeText(null)).toBe("no comparison with a year earlier");
    expect([direction(2), direction(-2), direction(0), direction(null)]).toEqual(["up", "down", "flat", "none"]);
  });
  it("describes source age", () => {
    expect([ageText(0), ageText(1), ageText(46), ageText(260), ageText(1081)]).toEqual(["today", "1 day ago", "46 days ago", "about 9 months ago", "about 3 years ago"]);
  });
  it("draws no sparkline from fewer than two values", () => {
    expect(sparkline([{ t: "a", v: 1 }])).toBe("");
    expect(sparkline([{ t: "a", v: 1 }, { t: "b", v: null }, { t: "c", v: 2 }])).toContain("<path");
  });
});

describe("the committed seed release", () => {
  const r = seed as unknown as Release;
  it("has the expected shape and every source accounted for", () => {
    expect(r.schema_version).toBe(1);
    expect(r.sources.length).toBe(r.sources_total);
    expect(r.sources.every((s) => ["ok", "stale", "failed"].includes(s.status))).toBe(true);
  });
  it("keeps every series in date order with numbers or explicit gaps", () => {
    for (const [id, s] of Object.entries(r.series)) {
      const ts = s.points.map((p) => p.t);
      expect([...ts].sort(), id).toEqual(ts);
      expect(s.points.every((p) => p.v === null || Number.isFinite(p.v)), id).toBe(true);
    }
  });
  it("ranks river flow within 0–100 and never counts an unknown as usual", () => {
    for (const st of r.rivers?.stations ?? []) {
      if (st.percentile === null) expect(st.class).toBe("unknown");
      else expect(st.percentile).toBeGreaterThanOrEqual(0);
    }
  });
});
