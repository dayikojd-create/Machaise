export type PaymentMethod = "Interac" | "Comptant" | "Carte" | "Autre";

export type InvoiceStatus = "created" | "sent" | "cancelled";

export interface RevenueEntry {
  id: string;
  date: string; // YYYY-MM-DD
  service: string;
  /** Montant saisi pour le service (TTC si taxRegistered était activé à ce moment, sinon HT) */
  enteredAmountCents: number;
  /** Prix avant taxes figé à l'enregistrement */
  preTaxCents: number;
  /** TPS figée à l'enregistrement (5 % du prix avant taxes) */
  tpsCents: number;
  /** TVQ figée à l'enregistrement (reste du montant) */
  tvqCents: number;
  /** Pourboire (jamais taxable) */
  tipCents: number;
  paymentMethod: PaymentMethod;
  taxRegisteredAtCreation: boolean;
  notes?: string;
}

export interface ReceiptAttachment {
  id: string;
  salonId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  uploadedAt: string;
}

export interface ExpenseEntry {
  id: string;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
  amountCents: number;
  hasReceipt: boolean;
  receipt?: ReceiptAttachment | null;
}

export interface InvoiceRecord {
  id: string;
  revenueId: string;
  invoiceNumber: string; // YYYY-0001
  issuedAt: string; // YYYY-MM-DD
  clientName: string;
  clientEmail?: string;
  status: InvoiceStatus;
  cancelledAt?: string;
}

export interface TaxBreakdown {
  preTaxCents: number;
  tpsCents: number;
  tvqCents: number;
}

/**
 * Calcule le prix avant taxes, la TPS (5 %) et la TVQ (reste) sur un montant TTC en cents.
 * Si non inscrit aux taxes, aucune taxe n'est extraite.
 */
export function calculateTaxes(
  enteredAmountCents: number,
  taxRegistered: boolean
): TaxBreakdown {
  if (!taxRegistered) {
    return {
      preTaxCents: enteredAmountCents,
      tpsCents: 0,
      tvqCents: 0,
    };
  }
  const preTaxCents = Math.round(enteredAmountCents / 1.14975);
  const tpsCents = Math.round(preTaxCents * 0.05);
  const tvqCents = enteredAmountCents - preTaxCents - tpsCents;
  return { preTaxCents, tpsCents, tvqCents };
}

export interface MonthSummary {
  year: number;
  month: number; // 1..12
  servicesCents: number;
  tipsCents: number;
  entriesCents: number; // servicesCents + tipsCents (hors taxes perçues)
  taxesCollectedCents: number;
  expensesCents: number;
  profitCents: number;
  taxReserveCents: number;
  remainingCents: number;
  byPaymentMethod: Record<PaymentMethod, number>;
  expensesByCategory: { category: string; amountCents: number }[];
  tpsBenchmark: {
    totalServicesCents: number;
    remainingBefore30kCents: number;
  };
}

function getYearMonth(dateStr: string): { year: number; month: number } {
  const [y, m] = dateStr.split("-").map(Number);
  return { year: y, month: m };
}

/**
 * Retourne les 4 trimestres civils : celui de (year, month) et les 3 précédents.
 */
function getFourQuarterRange(year: number, month: number): {
  startKey: number;
  endKey: number;
} {
  const qIndex = Math.floor((month - 1) / 3); // 0..3
  const endMonth = (qIndex + 1) * 3; // 3, 6, 9, 12
  const endKey = year * 12 + endMonth;
  const startKey = endKey - 11; // 12 mois inclusifs = 4 trimestres civils
  return { startKey, endKey };
}

export function computeMonthSummary(
  revenues: RevenueEntry[],
  expenses: ExpenseEntry[],
  year: number,
  month: number,
  reserveRateBps = 2500
): MonthSummary {
  const monthRevs = revenues.filter((r) => {
    const ym = getYearMonth(r.date);
    return ym.year === year && ym.month === month;
  });

  const monthExps = expenses.filter((e) => {
    const ym = getYearMonth(e.date);
    return ym.year === year && ym.month === month;
  });

  let servicesCents = 0;
  let tipsCents = 0;
  let taxesCollectedCents = 0;
  const byPaymentMethod: Record<PaymentMethod, number> = {
    Interac: 0,
    Comptant: 0,
    Carte: 0,
    Autre: 0,
  };

  for (const r of monthRevs) {
    servicesCents += r.preTaxCents;
    tipsCents += r.tipCents;
    taxesCollectedCents += r.tpsCents + r.tvqCents;
    const entryContribution = r.preTaxCents + r.tipCents;
    byPaymentMethod[r.paymentMethod] =
      (byPaymentMethod[r.paymentMethod] ?? 0) + entryContribution;
  }

  const entriesCents = servicesCents + tipsCents;

  let expensesCents = 0;
  const catMap = new Map<string, number>();
  for (const e of monthExps) {
    expensesCents += e.amountCents;
    catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amountCents);
  }

  const expensesByCategory = Array.from(catMap.entries())
    .map(([category, amountCents]) => ({ category, amountCents }))
    .sort((a, b) => b.amountCents - a.amountCents);

  const profitCents = entriesCents - expensesCents;
  const taxReserveCents =
    profitCents <= 0 ? 0 : Math.round((profitCents * reserveRateBps) / 10000);
  const remainingCents = profitCents - taxReserveCents;

  // Repère TPS/TVQ : services (hors pourboires, hors taxes) sur le trimestre civil du mois et les 3 précédents
  const { startKey, endKey } = getFourQuarterRange(year, month);
  let totalServicesCents = 0;
  for (const r of revenues) {
    const ym = getYearMonth(r.date);
    const key = ym.year * 12 + ym.month;
    if (key >= startKey && key <= endKey) {
      totalServicesCents += r.preTaxCents;
    }
  }

  return {
    year,
    month,
    servicesCents,
    tipsCents,
    entriesCents,
    taxesCollectedCents,
    expensesCents,
    profitCents,
    taxReserveCents,
    remainingCents,
    byPaymentMethod,
    expensesByCategory,
    tpsBenchmark: {
      totalServicesCents,
      remainingBefore30kCents: Math.max(0, 3000000 - totalServicesCents),
    },
  };
}

export function computePeriodSummary(
  revenues: RevenueEntry[],
  expenses: ExpenseEntry[],
  startDate: string,
  endDate: string,
  reserveRateBps = 2500
): Omit<MonthSummary, "year" | "month"> & { startDate: string; endDate: string } {
  const from = startDate <= endDate ? startDate : endDate;
  const to = startDate <= endDate ? endDate : startDate;

  const periodRevs = revenues.filter((r) => r.date >= from && r.date <= to);
  const periodExps = expenses.filter((e) => e.date >= from && e.date <= to);

  let servicesCents = 0;
  let tipsCents = 0;
  let taxesCollectedCents = 0;
  const byPaymentMethod: Record<PaymentMethod, number> = {
    Interac: 0,
    Comptant: 0,
    Carte: 0,
    Autre: 0,
  };

  for (const r of periodRevs) {
    servicesCents += r.preTaxCents;
    tipsCents += r.tipCents;
    taxesCollectedCents += r.tpsCents + r.tvqCents;
    const entryContribution = r.preTaxCents + r.tipCents;
    byPaymentMethod[r.paymentMethod] =
      (byPaymentMethod[r.paymentMethod] ?? 0) + entryContribution;
  }

  const entriesCents = servicesCents + tipsCents;

  let expensesCents = 0;
  const catMap = new Map<string, number>();
  for (const e of periodExps) {
    expensesCents += e.amountCents;
    catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amountCents);
  }

  const expensesByCategory = Array.from(catMap.entries())
    .map(([category, amountCents]) => ({ category, amountCents }))
    .sort((a, b) => b.amountCents - a.amountCents);

  const profitCents = entriesCents - expensesCents;
  const taxReserveCents =
    profitCents <= 0 ? 0 : Math.round((profitCents * reserveRateBps) / 10000);
  const remainingCents = profitCents - taxReserveCents;

  const endYm = getYearMonth(to);
  const { startKey, endKey } = getFourQuarterRange(endYm.year, endYm.month);
  let totalServicesCents = 0;
  for (const r of revenues) {
    const ym = getYearMonth(r.date);
    const key = ym.year * 12 + ym.month;
    if (key >= startKey && key <= endKey) {
      totalServicesCents += r.preTaxCents;
    }
  }

  return {
    startDate: from,
    endDate: to,
    servicesCents,
    tipsCents,
    entriesCents,
    taxesCollectedCents,
    expensesCents,
    profitCents,
    taxReserveCents,
    remainingCents,
    byPaymentMethod,
    expensesByCategory,
    tpsBenchmark: {
      totalServicesCents,
      remainingBefore30kCents: Math.max(0, 3000000 - totalServicesCents),
    },
  };
}

export interface YearSummary {
  year: number;
  months: MonthSummary[];
  entriesCents: number;
  expensesCents: number;
  taxesCollectedCents: number;
  profitCents: number;
  taxReserveCents: number; // Somme des 12 mois
  remainingCents: number;
}

export function computeYearSummary(
  revenues: RevenueEntry[],
  expenses: ExpenseEntry[],
  year: number,
  reserveRateBps = 2500
): YearSummary {
  const months: MonthSummary[] = [];
  let entriesCents = 0;
  let expensesCents = 0;
  let taxesCollectedCents = 0;
  let taxReserveCents = 0;

  for (let m = 1; m <= 12; m++) {
    const ms = computeMonthSummary(revenues, expenses, year, m, reserveRateBps);
    months.push(ms);
    entriesCents += ms.entriesCents;
    expensesCents += ms.expensesCents;
    taxesCollectedCents += ms.taxesCollectedCents;
    taxReserveCents += ms.taxReserveCents;
  }

  const profitCents = entriesCents - expensesCents;
  const remainingCents = profitCents - taxReserveCents;

  return {
    year,
    months,
    entriesCents,
    expensesCents,
    taxesCollectedCents,
    profitCents,
    taxReserveCents,
    remainingCents,
  };
}

/**
 * Génère le prochain numéro de facture unique et consécutif pour une année (ex: 2026-0001).
 * Ne réutilise jamais un numéro, même si une facture a été annulée.
 */
export function nextInvoiceNumber(
  existingInvoices: InvoiceRecord[],
  year: number
): string {
  const prefix = `${year}-`;
  let maxSeq = 0;
  for (const inv of existingInvoices) {
    if (inv.invoiceNumber.startsWith(prefix)) {
      const seq = Number.parseInt(inv.invoiceNumber.slice(prefix.length), 10);
      if (!Number.isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export function getActiveInvoiceForRevenue(
  invoices: InvoiceRecord[],
  revenueId: string
): InvoiceRecord | undefined {
  return invoices.find(
    (inv) => inv.revenueId === revenueId && inv.status !== "cancelled"
  );
}
