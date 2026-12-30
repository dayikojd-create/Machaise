import { jsPDF } from "jspdf";
import { InvoiceRecord, RevenueEntry } from "./finance";
import { formatCents } from "./format";

export interface SalonProfile {
  firstName: string;
  salonName: string;
  address: string;
  phone: string;
  email: string;
  logoDataUrl?: string;
  thankYouNote: string;
  taxRegistered: boolean;
  tpsNumber: string;
  tvqNumber: string;
  taxReserveRateBps: number;
  bookingUrl?: string;
  showBookingOnInvoice?: boolean;
}

export function buildInvoicePdfDoc(
  invoice: InvoiceRecord,
  revenue: RevenueEntry,
  salon: SalonProfile
): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const W = doc.internal.pageSize.getWidth();
  const margin = 48;

  // Bandeau supérieur vert olive Ma Chaise
  doc.setFillColor(148, 180, 50); // #94B432
  doc.rect(0, 0, W, 12, "F");

  // Logo facultatif ou pastille initiale
  let headerTextX = margin;
  if (salon.logoDataUrl && salon.logoDataUrl.startsWith("data:image/")) {
    try {
      doc.addImage(salon.logoDataUrl, "PNG", margin, 36, 48, 48);
      headerTextX = margin + 62;
    } catch {
      // ignore invalid logo format
    }
  }

  // En-tête salon
  doc.setTextColor(17, 24, 39);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(salon.salonName || "Mon Salon", headerTextX, 54);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  const contactLines = [salon.address, salon.phone, salon.email].filter(Boolean);
  contactLines.forEach((line, idx) => {
    doc.text(line, headerTextX, 70 + idx * 14);
  });

  // Bloc numéro & statut à droite
  doc.setTextColor(17, 24, 39);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("FACTURE", W - margin, 54, { align: "right" });

  doc.setFontSize(11);
  doc.setTextColor(92, 116, 24); // #5C7418
  doc.text(`N° ${invoice.invoiceNumber}`, W - margin, 72, { align: "right" });

  // Badge Payée ou Annulée
  const isCancelled = invoice.status === "cancelled";
  if (isCancelled) {
    doc.setFillColor(254, 226, 226);
    doc.roundedRect(W - margin - 76, 82, 76, 22, 11, 11, "F");
    doc.setTextColor(185, 28, 28);
    doc.setFontSize(10);
    doc.text("ANNULÉE", W - margin - 38, 97, { align: "center" });
  } else {
    doc.setFillColor(220, 252, 231);
    doc.roundedRect(W - margin - 66, 82, 66, 22, 11, 11, "F");
    doc.setTextColor(21, 128, 61);
    doc.setFontSize(10);
    doc.text("PAYÉE", W - margin - 33, 97, { align: "center" });
  }

  // Ligne séparatrice
  doc.setDrawColor(234, 236, 232);
  doc.setLineWidth(1);
  doc.line(margin, 128, W - margin, 128);

  // Infos cliente & dates
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text("FACTURÉ À", margin, 154);
  doc.text("DÉTAILS", W / 2 + 20, 154);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(17, 24, 39);
  doc.text(invoice.clientName, margin, 174);
  if (invoice.clientEmail) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(107, 114, 128);
    doc.text(invoice.clientEmail, margin, 190);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text(`Date de facture : ${invoice.issuedAt}`, W / 2 + 20, 174);
  doc.text(`Date du service : ${revenue.date}`, W / 2 + 20, 190);
  doc.text(`Paiement : ${revenue.paymentMethod}`, W / 2 + 20, 206);

  // Tableau du service
  const tableTop = 240;
  doc.setFillColor(247, 248, 246);
  doc.roundedRect(margin, tableTop, W - margin * 2, 30, 6, 6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text("DESCRIPTION", margin + 14, tableTop + 19);
  doc.text("MONTANT", W - margin - 14, tableTop + 19, { align: "right" });

  // Ligne service
  let y = tableTop + 52;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(17, 24, 39);
  doc.text(revenue.service, margin + 14, y);
  doc.text(formatCents(revenue.preTaxCents), W - margin - 14, y, {
    align: "right",
  });

  // Lignes taxes (seulement si applicables au moment de ce revenu)
  const hasTaxes = revenue.tpsCents > 0 || revenue.tvqCents > 0;
  if (hasTaxes) {
    y += 24;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `TPS (5 %)${salon.tpsNumber ? ` · ${salon.tpsNumber}` : ""}`,
      margin + 14,
      y
    );
    doc.text(formatCents(revenue.tpsCents), W - margin - 14, y, {
      align: "right",
    });

    y += 20;
    doc.text(
      `TVQ (9,975 %)${salon.tvqNumber ? ` · ${salon.tvqNumber}` : ""}`,
      margin + 14,
      y
    );
    doc.text(formatCents(revenue.tvqCents), W - margin - 14, y, {
      align: "right",
    });
  }

  // Pourboire
  y += 24;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(75, 85, 99);
  doc.text("Pourboire", margin + 14, y);
  doc.text(formatCents(revenue.tipCents), W - margin - 14, y, {
    align: "right",
  });

  // Total payé
  y += 22;
  doc.setFillColor(243, 248, 228); // #F3F8E4
  doc.roundedRect(margin, y, W - margin * 2, 42, 8, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(92, 116, 24);
  doc.text("TOTAL PAYÉ", margin + 14, y + 26);
  const totalPaidCents = revenue.enteredAmountCents + revenue.tipCents;
  doc.setFontSize(15);
  doc.text(formatCents(totalPaidCents), W - margin - 14, y + 26, {
    align: "right",
  });

  // Mot de remerciement
  if (salon.thankYouNote) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(107, 114, 128);
    doc.text(salon.thankYouNote, W / 2, y + 84, {
      align: "center",
      maxWidth: W - margin * 2,
    });
  }

  // Lien de réservation optionnel
  if (salon.showBookingOnInvoice && salon.bookingUrl) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(92, 116, 24);
    doc.text("Réserver ton prochain rendez-vous :", W / 2, y + 124, {
      align: "center",
    });
    doc.setFont("helvetica", "normal");
    doc.setTextColor(17, 24, 39);
    doc.text(salon.bookingUrl, W / 2, y + 140, { align: "center" });
  }

  // Pied de page discret
  doc.setFontSize(9);
  doc.setTextColor(156, 163, 175);
  doc.text("Généré avec Ma Chaise", W / 2, 740, { align: "center" });

  return doc;
}

export function downloadInvoicePdf(
  invoice: InvoiceRecord,
  revenue: RevenueEntry,
  salon: SalonProfile
) {
  const doc = buildInvoicePdfDoc(invoice, revenue, salon);
  doc.save(`Facture-${invoice.invoiceNumber}.pdf`);
}

export function getInvoicePdfBlob(
  invoice: InvoiceRecord,
  revenue: RevenueEntry,
  salon: SalonProfile
): Blob {
  const doc = buildInvoicePdfDoc(invoice, revenue, salon);
  return doc.output("blob");
}

export function getInvoicePdfBase64(
  invoice: InvoiceRecord,
  revenue: RevenueEntry,
  salon: SalonProfile
): string {
  const doc = buildInvoicePdfDoc(invoice, revenue, salon);
  const dataUri = doc.output("datauristring");
  return dataUri.split(",")[1] ?? "";
}
