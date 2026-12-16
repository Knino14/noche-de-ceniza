import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS game module without types
import * as rules from "../../game-src/rules.js";

describe("zombie game rules", () => {
  it("starts with 500 points", () => {
    expect(rules.RULES.START_POINTS).toBe(500);
  });
  it("pays +10 per hit, +60 per kill and +100 per headshot", () => {
    expect(rules.RULES.HIT).toBe(10);
    expect(rules.killPoints("body")).toBe(60);
    expect(rules.killPoints("head")).toBe(100);
  });
  it("pays +10 per repaired plank", () => {
    expect(rules.RULES.REPAIR).toBe(10);
  });
  it("charges 950 for the mystery box and 5000 for the weapon upgrade", () => {
    expect(rules.RULES.BOX).toBe(950);
    expect(rules.RULES.UPGRADE).toBe(5000);
  });
  it("doubles points during Puntos Dobles", () => {
    expect(rules.applyMultiplier(60, true)).toBe(120);
    expect(rules.applyMultiplier(60, false)).toBe(60);
  });
  it("shows chalk tallies for rounds 1-5 and numbers after", () => {
    expect(rules.roundDisplay(5)).toEqual({ type: "tally", marks: 5 });
    expect(rules.roundDisplay(6)).toEqual({ type: "number", value: 6 });
  });
});
