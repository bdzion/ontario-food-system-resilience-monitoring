import { describe, expect, it } from "vitest";
import expected from "../reference/expected.json";
import { scenarios } from "../../src/data";
import {
  compareChoices,
  holdValue,
  isWholeUnit,
  lastConfirmDay,
  parseField,
  runOnce,
  simulateDaily,
  simulateDeadline,
  type CaseParams,
} from "../../src/lib/calc";

const paramsOf = (id: string): CaseParams => {
  const c = scenarios().find((s) => s.id === id)!;
  return { ...c } as unknown as CaseParams;
};

describe("reference outcomes (tests/reference/expected.json)", () => {
  for (const c of scenarios()) {
    it(`${c.id}: routine, early and wait match the frozen results`, () => {
      const out = compareChoices(paramsOf(c.id), "verified");
      const e = (expected.cases as Record<string, { gap: number[]; end_stock?: number[]; missed_days?: number[][] }>)[c.id];
      expect(out.map((o) => (o.result.kind === "missing" ? NaN : o.result.unmet))).toEqual(e.gap);
      if (e.end_stock) {
        expect(out.map((o) => (o.result.kind === "daily" ? o.result.endStock : NaN))).toEqual(e.end_stock);
        expect(out.map((o) => (o.result.kind === "daily" ? o.result.missedDays : []))).toEqual(e.missed_days);
      }
    });

    it(`${c.id}: a backup that shares the failed constraint equals the routine result`, () => {
      const out = compareChoices(paramsOf(c.id), "unavailable");
      const routine = (expected.cases as Record<string, { gap: number[] }>)[c.id].gap[0];
      expect(out.map((o) => (o.result.kind === "missing" ? NaN : o.result.unmet))).toEqual([routine, routine, routine]);
    });

    it(`${c.id}: unknown eligibility reports bounds between the two outcomes`, () => {
      const out = compareChoices(paramsOf(c.id), "unknown");
      const gap = (expected.cases as Record<string, { gap: number[] }>)[c.id].gap;
      expect(out[1].range).toEqual([Math.min(gap[1], gap[0]), Math.max(gap[1], gap[0])]);
      expect(out[2].range).toEqual([Math.min(gap[2], gap[0]), Math.max(gap[2], gap[0])]);
    });
  }
});

describe("daily stock rules", () => {
  const base = { days: 14, stock: 10, dailyNeed: 1, backup: 4 };

  it("a delivery on day 10 (the first short day) prevents any gap", () => {
    const r = simulateDaily({ ...base, arrivalDay: 10 });
    expect(r.kind === "daily" && r.unmet).toBe(0);
  });
  it("a delivery on day 11 leaves 1 tonne unmet: it cannot fill day 10", () => {
    const r = simulateDaily({ ...base, arrivalDay: 11 });
    expect(r.kind === "daily" && r.unmet).toBe(1);
    expect(r.kind === "daily" && r.missedDays).toEqual([10]);
  });
  it("a delivery on day 14 falls after the horizon and leaves 4 tonnes unmet", () => {
    const r = simulateDaily({ ...base, arrivalDay: 14 });
    expect(r.kind === "daily" && r.unmet).toBe(4);
  });
  it("delayed forage misses days 10 and 11 and ends with 2 tonnes", () => {
    const r = simulateDaily({ ...base, arrivalDay: 12 });
    expect(r.kind === "daily" && [r.unmet, r.missedDays, r.endStock]).toEqual([2, [10, 11], 2]);
  });
  it("northern delayed delivery misses days 5 and 6 and ends with 80 units", () => {
    const r = simulateDaily({ days: 8, stock: 200, dailyNeed: 40, backup: 120, arrivalDay: 7 });
    expect(r.kind === "daily" && [r.unmet, r.missedDays, r.endStock]).toEqual([80, [5, 6], 80]);
  });
  it("fractional tonnes are exact (no binary rounding drift)", () => {
    const r = simulateDaily({ days: 3, stock: 0.3, dailyNeed: 0.1, backup: 0, arrivalDay: null });
    expect(r.kind === "daily" && [r.unmet, r.endStock]).toEqual([0, 0]);
  });
  it("missing stock produces an explanation, not a number", () => {
    const r = simulateDaily({ ...base, stock: null, arrivalDay: null });
    expect(r).toEqual({ kind: "missing", missing: ["stock"] });
  });
  it("first shortfall and last confirmation day for forage are day 10 and day 3", () => {
    expect(lastConfirmDay(paramsOf("forage"))).toBe(3);
  });
});

describe("deadline rules", () => {
  const p = { demand: 1000, regular: 800, dueDay: 4 };
  it("a 300-carton backup arriving on the due day closes the gap and caps service at 100%", () => {
    const r = simulateDeadline({ ...p, backup: 300, arrivalDay: 4 });
    expect(r.kind === "deadline" && [r.unmet, r.servicePct, r.backupCredited]).toEqual([0, 100, 200]);
  });
  it("the same backup arriving on day 5 leaves 200 uncovered", () => {
    const r = simulateDeadline({ ...p, backup: 300, arrivalDay: 5 });
    expect(r.kind === "deadline" && r.unmet).toBe(200);
  });
  it("zero demand gives zero unmet and no percentage", () => {
    const r = simulateDeadline({ demand: 0, regular: 0, dueDay: 4, backup: 150, arrivalDay: 3 });
    expect(r.kind === "deadline" && [r.unmet, r.servicePct]).toEqual([0, null]);
  });
  it("unknown demand produces an explanation", () => {
    expect(simulateDeadline({ ...p, demand: null, backup: 150, arrivalDay: 3 })).toEqual({ kind: "missing", missing: ["demand"] });
  });
  it("regular supply above demand is capped", () => {
    const r = simulateDeadline({ demand: 100, regular: 250, dueDay: 1, backup: 0, arrivalDay: null });
    expect(r.kind === "deadline" && [r.credited, r.unmet]).toEqual([100, 0]);
  });
  it("produce: a batch is credited once even if the same stock is offered twice", () => {
    const r = runOnce({ ...paramsOf("produce"), backup: 150 }, 3);
    expect(r.kind === "deadline" && r.backupCredited).toBe(150);
  });
});

describe("input validation", () => {
  const qtyRule = { integer: false, allowBlank: true };
  const dayRule = { integer: true, allowBlank: false, max: 60 };
  it("rejects text, negatives and fractional days", () => {
    expect(parseField("abc", qtyRule)).toEqual({ ok: false, error: "number" });
    expect(parseField("-3", qtyRule)).toEqual({ ok: false, error: "negative" });
    expect(parseField("2.5", dayRule)).toEqual({ ok: false, error: "integer" });
    expect(parseField("", dayRule)).toEqual({ ok: false, error: "required" });
  });
  it("keeps a legitimate zero and treats blank as unknown where allowed", () => {
    expect(parseField("0", qtyRule)).toEqual({ ok: true, value: 0 });
    expect(parseField("  ", qtyRule)).toEqual({ ok: true, value: null });
    expect(parseField("1,000", { integer: true, allowBlank: false })).toEqual({ ok: true, value: 1000 });
  });
  it("cartons and locally defined units are whole; tonnes and litres are not", () => {
    expect(isWholeUnit("cartons")).toBe(true);
    expect(isWholeUnit("locally defined order units")).toBe(true);
    expect(isWholeUnit("tonnes of usable forage dry matter")).toBe(false);
    expect(isWholeUnit("litres")).toBe(false);
  });
});

describe("early-action teaching example", () => {
  const base = { cost: 300, avoided: 1500, success: 0.8 };
  it("expected net benefit is −180, 0 and +180 CAD at 10%, 25% and 40%", () => {
    expect([0.1, 0.25, 0.4].map((d) => holdValue({ ...base, disruption: d }).expected)).toEqual([-180, 0, 180]);
  });
  it("break-even disruption probability is 25%, rising to 50% when success falls to 40%", () => {
    expect(holdValue({ ...base, disruption: null }).breakEven).toBeCloseTo(0.25, 12);
    expect(holdValue({ ...base, success: 0.4, disruption: null }).breakEven).toBeCloseTo(0.5, 12);
  });
  it("with no probability assigned, no expected value is produced", () => {
    expect(holdValue({ ...base, disruption: null }).expected).toBeNull();
  });
  it("with zero chance of success the hold can never break even", () => {
    expect(holdValue({ ...base, success: 0, disruption: 0.9 }).breakEven).toBeNull();
  });
});
