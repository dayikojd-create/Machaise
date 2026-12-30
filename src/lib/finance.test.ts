import { describe, it, expect } from "vitest";
import {
  calculateTaxes,
  computeMonthSummary,
  computeYearSummary,
  nextInvoiceNumber,
  RevenueEntry,
  ExpenseEntry,
  InvoiceRecord,
} from "./finance";

describe("Calculs financiers Ma Chaise", () => {
  it("vérifie les résultats attendus avec taxes désactivées (décembre et année 2026)", () => {
    const revenues: RevenueEntry[] = [
      {
        id: "r1",
        date: "2026-12-22",
        service: "Tresses",
        enteredAmountCents: 16000,
        ...calculateTaxes(16000, false),
        tipCents: 2000,
        paymentMethod: "Interac",
        taxRegisteredAtCreation: false,
      },
      {
        id: "r2",
        date: "2026-12-22",
        service: "Coupe",
        enteredAmountCents: 4500,
        ...calculateTaxes(4500, false),
        tipCents: 0,
        paymentMethod: "Comptant",
        taxRegisteredAtCreation: false,
      },
      {
        id: "r3",
        date: "2026-12-23",
        service: "Coloration",
        enteredAmountCents: 14000,
        ...calculateTaxes(14000, false),
        tipCents: 1000,
        paymentMethod: "Carte",
        taxRegisteredAtCreation: false,
      },
    ];

    const expenses: ExpenseEntry[] = [
      {
        id: "e1",
        date: "2026-12-23",
        category: "Produits",
        description: "Mèches pour tresses",
        amountCents: 7500,
        hasReceipt: true,
      },
      {
        id: "e2",
        date: "2026-11-30",
        category: "Publicité",
        description: "Cartes d'affaires",
        amountCents: 5000,
        hasReceipt: true,
      },
    ];

    const dec = computeMonthSummary(revenues, expenses, 2026, 12);
    expect(dec.entriesCents).toBe(37500); // 375,00 $
    expect(dec.expensesCents).toBe(7500); // 75,00 $
    expect(dec.profitCents).toBe(30000); // 300,00 $
    expect(dec.taxReserveCents).toBe(7500); // 75,00 $
    expect(dec.remainingCents).toBe(22500); // 225,00 $
    expect(dec.byPaymentMethod.Interac).toBe(18000);
    expect(dec.byPaymentMethod.Comptant).toBe(4500);
    expect(dec.byPaymentMethod.Carte).toBe(15000);

    const y2026 = computeYearSummary(revenues, expenses, 2026);
    expect(y2026.entriesCents).toBe(37500); // 375,00 $
    expect(y2026.expensesCents).toBe(12500); // 125,00 $
    expect(y2026.profitCents).toBe(25000); // 250,00 $
    expect(y2026.taxReserveCents).toBe(7500); // somme des 12 mois = 75,00 $
    expect(y2026.remainingCents).toBe(17500); // 175,00 $
  });

  it("extrait TPS et TVQ correctement pour 114,98 $ sans pourboire", () => {
    const tax = calculateTaxes(11498, true);
    expect(tax.preTaxCents).toBe(10000); // 100,00 $
    expect(tax.tpsCents).toBe(500); // 5,00 $
    expect(tax.tvqCents).toBe(998); // 9,98 $

    const revenues: RevenueEntry[] = [
      {
        id: "r-tax",
        date: "2026-12-10",
        service: "Coloration",
        enteredAmountCents: 11498,
        ...tax,
        tipCents: 0,
        paymentMethod: "Interac",
        taxRegisteredAtCreation: true,
      },
    ];
    const dec = computeMonthSummary(revenues, [], 2026, 12);
    expect(dec.entriesCents).toBe(10000); // 100,00 $
    expect(dec.taxesCollectedCents).toBe(1498); // 14,98 $
  });

  it("génère des numéros de facture uniques et ne réutilise jamais un numéro annulé", () => {
    const invoices: InvoiceRecord[] = [
      {
        id: "i1",
        revenueId: "r1",
        invoiceNumber: "2026-0001",
        issuedAt: "2026-12-22",
        clientName: "Camille",
        status: "cancelled",
        cancelledAt: "2026-12-22",
      },
    ];
    expect(nextInvoiceNumber(invoices, 2026)).toBe("2026-0002");
  });
});
