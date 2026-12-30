import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import {
  computeMonthMileageTenths,
  computeTripTotalTenths,
  computeYearOdometerStats,
  formatKm,
  formatPercentOneDecimal,
  MileageTrip,
} from "./mileage";
import { computeMonthSummary } from "./finance";
import { buildAccountantWorkbook } from "./accountant-xlsx";

describe("Fonction 1 : Kilométrage et Odomètre", () => {
  it("calcule aller-retour, total du mois, odomètre et n'affecte aucun total financier", () => {
    const trip1: MileageTrip = {
      id: "t1",
      salonId: "s1",
      date: "2026-12-22",
      departure: "Salon",
      destination: "Fournisseur",
      reason: "Achat de produits",
      oneWayTenthsKm: 125, // 12,5 km
      roundTrip: true,
      totalTenthsKm: computeTripTotalTenths(125, true),
    };
    expect(trip1.totalTenthsKm).toBe(250); // 25 km
    expect(formatKm(trip1.totalTenthsKm)).toBe("25\u00A0km");

    const trip2: MileageTrip = {
      id: "t2",
      salonId: "s1",
      date: "2026-12-23",
      departure: "Salon",
      destination: "Longueuil",
      reason: "Chez une cliente ou un client",
      oneWayTenthsKm: 80, // 8 km
      roundTrip: false,
      totalTenthsKm: computeTripTotalTenths(80, false),
    };
    expect(trip2.totalTenthsKm).toBe(80); // 8 km

    const trips = [trip1, trip2];
    const decTotal = computeMonthMileageTenths(trips, 2026, 12);
    expect(decTotal).toBe(330); // 33 km
    expect(formatKm(decTotal)).toBe("33\u00A0km");

    // Aucun impact sur les totaux financiers
    const fin = computeMonthSummary([], [], 2026, 12);
    expect(fin.entriesCents).toBe(0);
    expect(fin.expensesCents).toBe(0);
    expect(fin.profitCents).toBe(0);
    expect(fin.taxReserveCents).toBe(0);

    // Odomètre : 45 000 début, 55 000 fin -> 10 000 km totaux, 33 km pro, 0,3 %
    const odo = computeYearOdometerStats(
      trips,
      { year: 2026, startKm: 45000, endKm: 55000 },
      2026
    );
    expect(odo.error).toBeNull();
    expect(odo.totalKm).toBe(10000);
    expect(odo.proTenthsKm).toBe(330);
    expect(formatPercentOneDecimal(odo.proPercent)).toBe("0,3\u00A0%");

    // Export Excel contient la feuille Kilométrage avec total 33 km
    const { wb } = buildAccountantWorkbook(
      [],
      [],
      [],
      2026,
      2500,
      trips,
      { year: 2026, startKm: 45000, endKm: 55000 }
    );
    expect(wb.SheetNames).toContain("Kilométrage");
    const kmRows = XLSX.utils.sheet_to_json<{ Date: string; km: number }>(
      wb.Sheets["Kilométrage"]
    );
    const totalRow = kmRows.find((r) => r.Date === "TOTAL");
    expect(totalRow?.km).toBe(33);
  });
});
