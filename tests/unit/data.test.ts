import { describe, expect, it } from "vitest";
import expected from "../reference/expected.json";
import { baseline, market, regions, registry, scenarios, sources } from "../../src/data";
import { latestChange, screen, readQuotes } from "../../src/lib/prices";
import { hiddenCount, replayDates, snapDate, visibleAt } from "../../src/lib/evidence";
import { fmtCad, fmtDate, fmtNum, fmtPct, operatorWord } from "../../src/lib/format";

describe("release inventory", () => {
  it("has 60 sources with web links and 50 indicators that cite real sources", () => {
    const ids = new Set(sources().map((s) => s.id));
    expect(ids.size).toBe(60);
    expect(sources().every((s) => /^https?:\/\//.test(s.url))).toBe(true);
    const reg = registry();
    expect(reg.length).toBe(50);
    expect(reg.every((r) => r.source_ids.every((id) => ids.has(id)))).toBe(true);
  });
  it("has 21 baseline facts and six regional profiles; Thunder Bay corn stays blank", () => {
    expect(baseline().length).toBe(21);
    const rs = regions();
    expect(rs.length).toBe(6);
    const tb = rs.find((r) => r.profile === "Thunder Bay")!;
    expect([tb.corn_bu_per_acre, tb.yield_pct_of_afy, tb.fully_reported_pct]).toEqual([null, null, null]);
    const pb = rs.find((r) => r.profile === "Peterborough")!;
    expect([pb.yield_pct_of_afy, pb.fully_reported_pct]).toEqual([54, 41]);
  });
});

describe("market screen", () => {
  const m = market();
  it("has 816 observations, 159 complete product-weeks and 141 eligible centre weeks", () => {
    expect(m.quotes.length).toBe(816);
    expect(m.problems.length).toBe(0);
    expect(m.weeks.filter((w) => w.complete).length).toBe(159);
    expect(m.triples.length).toBe(141);
  });
  it("reproduces the counts at every threshold", () => {
    for (const [h, counts] of Object.entries(expected.weekly)) {
      const s = screen(m.triples, Number(h));
      expect([s.tp, s.fp, s.fn, s.tn]).toEqual(counts);
    }
  });
  it("10% signal: 19 flags, precision 21.1%, recall 19.0%, base rate 21/141", () => {
    const s = screen(m.triples, 10);
    expect(s.flags).toBe(19);
    expect(fmtPct(s.precision)).toBe("21.1%");
    expect(fmtPct(s.recall)).toBe("19.0%");
    expect(s.events).toBe(21);
  });
  it("latest weekly comparison: tomatoes 22.00 → 26.50 (+20.5%), peppers −2.1%, carrots +3.0%", () => {
    const t = latestChange(m.weeks, "tomatoes-otv-on")!;
    expect([t.from.mean, t.to.mean, fmtPct(t.pct, 1, true)]).toEqual([22, 26.5, "+20.5%"]);
    expect(fmtPct(latestChange(m.weeks, "peppers-red-on")!.pct, 1, true)).toBe("−2.1%");
    expect(fmtPct(latestChange(m.weeks, "carrots-jumbo-on")!.pct, 1, true)).toBe("+3.0%");
    for (const [k, v] of Object.entries(expected.latest_cad)) {
      const c = latestChange(m.weeks, k)!;
      expect([c.from.mean, c.to.mean]).toEqual(v);
    }
  });
  it("an invalid row is reported and excluded, not silently used", () => {
    const { quotes, problems } = readQuotes([
      { series_id: "x", date: "2026-01-05", low_cad: "10", high_cad: "8", mid_cad: "9" },
      { series_id: "x", date: "2026-01-06", low_cad: "8", high_cad: "10", mid_cad: "9" },
      { series_id: "x", date: "2026-01-06", low_cad: "8", high_cad: "10", mid_cad: "9" },
      { series_id: "x", date: "2026-01-10", low_cad: "8", high_cad: "10", mid_cad: "9" },
    ]);
    expect(quotes.length).toBe(1);
    expect(problems.map((p) => p.reason)).toEqual(["low, midpoint and high are out of order", "duplicate date", "weekend date"]);
  });
});

describe("temporal filtering", () => {
  const forage = scenarios().find((s) => s.id === "forage")!;
  it("on July 31, 2025 only the crop report is visible", () => {
    const v = visibleAt(forage.evidence, "2025-07-31");
    expect(v.map((e) => e.source_id)).toEqual([31]);
    expect(v.some((e) => e.available_from >= "2025-08-07")).toBe(false);
    expect(hiddenCount(forage.evidence, "2025-07-31")).toBe(4);
  });
  it("advancing reveals new items; rewinding hides them again", () => {
    expect(visibleAt(forage.evidence, "2025-08-22").map((e) => e.source_id)).toEqual([31, 32, 33]);
    expect(visibleAt(forage.evidence, "2025-07-31").length).toBe(1);
  });
  it("retrospective summaries appear only at their own publication dates", () => {
    expect(visibleAt(forage.evidence, "2025-11-12").some((e) => e.source_id === 34)).toBe(false);
    expect(visibleAt(forage.evidence, "2025-11-13").some((e) => e.source_id === 34)).toBe(true);
    expect(visibleAt(forage.evidence, "2026-11-11").some((e) => e.source_id === 35)).toBe(false);
  });
  it("replay stops and date snapping", () => {
    expect(replayDates(forage.evidence)).toEqual(["2025-07-31", "2025-08-07", "2025-08-22", "2025-11-13", "2026-11-12"]);
    expect(snapDate(forage.evidence, "2025-08-10")).toBe("2025-08-07");
    expect(snapDate(forage.evidence, "2020-01-01")).toBe("2025-07-31");
    expect(snapDate(forage.evidence, null)).toBe("2025-07-31");
  });
  it("the 2019 grain case has no evidence from later years", () => {
    const grain = scenarios().find((s) => s.id === "grain")!;
    expect(grain.evidence.every((e) => e.available_from.startsWith("2019"))).toBe(true);
  });
  it("cases without dated evidence have no replay stops", () => {
    for (const id of ["dairy", "north"]) {
      const c = scenarios().find((s) => s.id === id)!;
      expect(snapDate(c.evidence, "2025-01-01")).toBeNull();
    }
  });
});

describe("data-state formatting", () => {
  it("formats missing values, signs, dates and operators", () => {
    expect(fmtNum(null)).toBe("—");
    expect(fmtPct(null)).toBe("not defined");
    expect(fmtCad(-180, 0)).toBe("−CAD 180");
    expect(fmtNum(1499028)).toBe("1,499,028");
    expect(fmtDate("2025-07-31")).toBe("July 31, 2025");
    expect([operatorWord("gt"), operatorWord("approx"), operatorWord("eq"), operatorWord("derived")]).toEqual(["more than", "about", "", "calculated"]);
  });
});
