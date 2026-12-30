import * as XLSX from "xlsx";
import JSZip from "jszip";
import {
  computeYearSummary,
  ExpenseEntry,
  InvoiceRecord,
  RevenueEntry,
} from "./finance";
import { MileageTrip, VehicleOdometer } from "./mileage";
import { formatReceiptExportFilename } from "./receipts";

const MONTH_NAMES = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];

function centsToDollars(cents: number): number {
  return Math.round(cents) / 100;
}

export function buildAccountantWorkbook(
  revenues: RevenueEntry[],
  expenses: ExpenseEntry[],
  invoices: InvoiceRecord[],
  year: number,
  reserveRateBps: number,
  mileageTrips: MileageTrip[] = [],
  odometer?: VehicleOdometer
) {
  const wb = XLSX.utils.book_new();
  const yearSummary = computeYearSummary(
    revenues,
    expenses,
    year,
    reserveRateBps
  );

  // 1. Sommaire annuel
  const summaryRows = yearSummary.months.map((m, idx) => ({
    Mois: MONTH_NAMES[idx],
    "Entrées ($)": centsToDollars(m.entriesCents),
    "Dépenses ($)": centsToDollars(m.expensesCents),
    "Bénéfice ($)": centsToDollars(m.profitCents),
    "À mettre de côté ($)": centsToDollars(m.taxReserveCents),
    "Reste ($)": centsToDollars(m.remainingCents),
    "Taxes perçues ($)": centsToDollars(m.taxesCollectedCents),
  }));
  summaryRows.push({
    Mois: "TOTAL",
    "Entrées ($)": centsToDollars(yearSummary.entriesCents),
    "Dépenses ($)": centsToDollars(yearSummary.expensesCents),
    "Bénéfice ($)": centsToDollars(yearSummary.profitCents),
    "À mettre de côté ($)": centsToDollars(yearSummary.taxReserveCents),
    "Reste ($)": centsToDollars(yearSummary.remainingCents),
    "Taxes perçues ($)": centsToDollars(yearSummary.taxesCollectedCents),
  });
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, "Sommaire annuel");

  // 2. Revenus (avec colonne Numéro de facture + Taxes perçues)
  const yearRevs = revenues
    .filter((r) => r.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date));

  const revRows = yearRevs.map((r) => {
    const activeInv = invoices.find(
      (i) => i.revenueId === r.id && i.status !== "cancelled"
    );
    return {
      Date: r.date,
      Service: r.service,
      "Prix avant taxes ($)": centsToDollars(r.preTaxCents),
      "TPS ($)": centsToDollars(r.tpsCents),
      "TVQ ($)": centsToDollars(r.tvqCents),
      "Pourboire ($)": centsToDollars(r.tipCents),
      "Moyen de paiement": r.paymentMethod,
      "Numéro de facture": activeInv ? activeInv.invoiceNumber : "",
    };
  });
  const wsRevs = XLSX.utils.json_to_sheet(
    revRows.length > 0
      ? revRows
      : [
          {
            Date: "",
            Service: "",
            "Prix avant taxes ($)": 0,
            "TPS ($)": 0,
            "TVQ ($)": 0,
            "Pourboire ($)": 0,
            "Moyen de paiement": "",
            "Numéro de facture": "",
          },
        ]
  );
  XLSX.utils.book_append_sheet(wb, wsRevs, "Revenus");

  // 3. Dépenses (avec colonne Reçu = nom exact du fichier ou "Manquant")
  const yearExps = expenses
    .filter((e) => e.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date));

  let seq = 0;
  const receiptFiles: { fileName: string; dataUrl: string }[] = [];

  const expRows = yearExps.map((e) => {
    let receiptCol = "Manquant";
    if (e.receipt?.dataUrl) {
      seq += 1;
      const fileName = formatReceiptExportFilename(e, seq);
      receiptCol = fileName;
      receiptFiles.push({ fileName, dataUrl: e.receipt.dataUrl });
    }
    return {
      Date: e.date,
      Catégorie: e.category,
      Description: e.description,
      "Montant ($)": centsToDollars(e.amountCents),
      "Reçu gardé": e.hasReceipt ? "Oui" : "Non",
      Reçu: receiptCol,
    };
  });
  const wsExps = XLSX.utils.json_to_sheet(
    expRows.length > 0
      ? expRows
      : [
          {
            Date: "",
            Catégorie: "",
            Description: "",
            "Montant ($)": 0,
            "Reçu gardé": "",
            Reçu: "",
          },
        ]
  );
  XLSX.utils.book_append_sheet(wb, wsExps, "Dépenses");

  // 4. Kilométrage
  const yearTrips = mileageTrips
    .filter((t) => t.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalTenths = yearTrips.reduce((s, t) => s + t.totalTenthsKm, 0);
  const kmRows: Record<string, string | number>[] = yearTrips.map((t) => ({
    Date: t.date,
    Départ: t.departure,
    Destination: t.destination,
    Raison:
      t.reason === "Autre" && t.customReason
        ? `Autre : ${t.customReason}`
        : t.reason,
    "Aller-retour": t.roundTrip ? "Oui" : "Non",
    km: Math.round(t.totalTenthsKm) / 10,
  }));

  kmRows.push({
    Date: "TOTAL",
    Départ: "",
    Destination: "",
    Raison: "",
    "Aller-retour": "",
    km: Math.round(totalTenths) / 10,
  });

  if (
    odometer &&
    (odometer.startKm !== undefined || odometer.endKm !== undefined)
  ) {
    kmRows.push({
      Date: "",
      Départ: "",
      Destination: "",
      Raison: "",
      "Aller-retour": "",
      km: "",
    });
    if (odometer.startKm !== undefined) {
      kmRows.push({
        Date: "Odomètre début",
        Départ: "",
        Destination: "",
        Raison: "",
        "Aller-retour": "",
        km: odometer.startKm,
      });
    }
    if (odometer.endKm !== undefined) {
      kmRows.push({
        Date: "Odomètre fin",
        Départ: "",
        Destination: "",
        Raison: "",
        "Aller-retour": "",
        km: odometer.endKm,
      });
    }
    if (odometer.startKm !== undefined && odometer.endKm !== undefined) {
      const totalVeh = odometer.endKm - odometer.startKm;
      const pct =
        totalVeh > 0
          ? Math.round(((totalTenths / 10) / totalVeh) * 1000) / 10
          : 0;
      kmRows.push({
        Date: "Km totaux véhicule",
        Départ: "",
        Destination: "",
        Raison: "",
        "Aller-retour": "",
        km: totalVeh,
      });
      kmRows.push({
        Date: "% professionnel",
        Départ: "",
        Destination: "",
        Raison: "",
        "Aller-retour": "",
        km: `${pct.toFixed(1).replace(".", ",")} %`,
      });
    }
  }

  const wsKm = XLSX.utils.json_to_sheet(kmRows);
  XLSX.utils.book_append_sheet(wb, wsKm, "Kilométrage");

  return { wb, receiptFiles };
}

export function downloadAccountantExcel(
  revenues: RevenueEntry[],
  expenses: ExpenseEntry[],
  invoices: InvoiceRecord[],
  year: number,
  reserveRateBps: number,
  salonName: string,
  mileageTrips: MileageTrip[] = [],
  odometer?: VehicleOdometer
) {
  const { wb } = buildAccountantWorkbook(
    revenues,
    expenses,
    invoices,
    year,
    reserveRateBps,
    mileageTrips,
    odometer
  );
  const safeName = (salonName || "MaChaise").replace(/[^a-zA-Z0-9_-]/g, "_");
  XLSX.writeFile(wb, `${safeName}-Comptable-${year}.xlsx`);
}

export async function buildAccountantZipBuffer(
  revenues: RevenueEntry[],
  expenses: ExpenseEntry[],
  invoices: InvoiceRecord[],
  year: number,
  reserveRateBps: number,
  salonName: string,
  mileageTrips: MileageTrip[] = [],
  odometer?: VehicleOdometer
): Promise<Uint8Array> {
  const { wb, receiptFiles } = buildAccountantWorkbook(
    revenues,
    expenses,
    invoices,
    year,
    reserveRateBps,
    mileageTrips,
    odometer
  );
  const safeName = (salonName || "MaChaise").replace(/[^a-zA-Z0-9_-]/g, "_");
  const excelArray = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

  const zip = new JSZip();
  zip.file(`${safeName}-Comptable-${year}.xlsx`, excelArray);

  const folder = zip.folder("Reçus");
  if (folder) {
    for (const rf of receiptFiles) {
      const base64 = rf.dataUrl.split(",")[1] ?? "";
      folder.file(rf.fileName, base64, { base64: true });
    }
  }

  return await zip.generateAsync({ type: "uint8array" });
}

export async function downloadAccountantZip(
  revenues: RevenueEntry[],
  expenses: ExpenseEntry[],
  invoices: InvoiceRecord[],
  year: number,
  reserveRateBps: number,
  salonName: string,
  mileageTrips: MileageTrip[] = [],
  odometer?: VehicleOdometer
) {
  const bytes = await buildAccountantZipBuffer(
    revenues,
    expenses,
    invoices,
    year,
    reserveRateBps,
    salonName,
    mileageTrips,
    odometer
  );
  const safeName = (salonName || "MaChaise").replace(/[^a-zA-Z0-9_-]/g, "_");
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/zip",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName}-Comptable-${year}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
