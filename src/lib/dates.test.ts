import { describe, expect, it } from "vitest";
import { getMonthRange, todayInToronto } from "./dates";

describe("Dates au fuseau du Québec", () => {
  it("garde la date du jour en soirée, l'hiver comme l'été", () => {
    // 29 décembre, 20 h 50 (UTC-5)
    expect(todayInToronto(new Date("2026-12-30T01:50:00Z"))).toBe("2026-12-29");
    // 15 juillet, 21 h 30 (UTC-4)
    expect(todayInToronto(new Date("2026-07-16T01:30:00Z"))).toBe("2026-07-15");
  });

  it("change de jour et d'année à minuit au Québec", () => {
    expect(todayInToronto(new Date("2027-01-01T04:59:59Z"))).toBe("2026-12-31");
    expect(todayInToronto(new Date("2027-01-01T05:00:00Z"))).toBe("2027-01-01");
  });

  it("donne les bornes du mois, années bissextiles comprises", () => {
    expect(getMonthRange(2027, 1)).toEqual({ start: "2027-01-01", end: "2027-01-31" });
    expect(getMonthRange(2028, 2)).toEqual({ start: "2028-02-01", end: "2028-02-29" });
  });
});
