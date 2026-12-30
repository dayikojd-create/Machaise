"use client";

import React, { useState } from "react";
import {
  X,
  Download,
  Share2,
  Mail,
  AlertTriangle,
  CheckCircle2,
  Ban,
} from "lucide-react";
import { InvoiceRecord, RevenueEntry } from "@/lib/finance";
import { formatCents } from "@/lib/format";
import {
  downloadInvoicePdf,
  getInvoicePdfBase64,
  getInvoicePdfBlob,
} from "@/lib/invoice-pdf";
import { useAppStore } from "@/lib/store";

interface InvoiceModalProps {
  revenue: RevenueEntry;
  activeInvoice?: InvoiceRecord;
  onClose: () => void;
}

export function InvoiceModal({
  revenue,
  activeInvoice,
  onClose,
}: InvoiceModalProps) {
  const { activeAccount, createInvoice, markInvoiceSent, cancelInvoice } =
    useAppStore();
  const { salon } = activeAccount;

  const [clientName, setClientName] = useState(
    activeInvoice?.clientName ?? ""
  );
  const [clientEmail, setClientEmail] = useState(
    activeInvoice?.clientEmail ?? ""
  );
  const [confirmSend, setConfirmSend] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState(false);

  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    createInvoice(revenue.id, clientName, clientEmail);
  };

  const handleShare = async () => {
    if (!activeInvoice) return;
    try {
      const blob = getInvoicePdfBlob(activeInvoice, revenue, salon);
      const file = new File(
        [blob],
        `Facture-${activeInvoice.invoiceNumber}.pdf`,
        { type: "application/pdf" }
      );
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Facture ${activeInvoice.invoiceNumber}`,
          files: [file],
        });
      } else {
        await navigator.share({
          title: `Facture ${activeInvoice.invoiceNumber}`,
          text: `Facture ${activeInvoice.invoiceNumber} — ${salon.salonName}`,
        });
      }
    } catch {
      // L'utilisateur a annulé le partage
    }
  };

  const handleSendEmail = async () => {
    if (!activeInvoice || !clientEmail.trim()) return;
    setSending(true);
    setSendError(null);
    try {
      const pdfBase64 = getInvoicePdfBase64(activeInvoice, revenue, salon);
      const totalPaid = formatCents(
        revenue.enteredAmountCents + revenue.tipCents
      );
      const res = await fetch("/api/invoices/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salonId: activeAccount.id,
          salonName: salon.salonName,
          salonEmail: salon.email,
          recipientEmail: clientEmail.trim(),
          clientName: activeInvoice.clientName,
          invoiceNumber: activeInvoice.invoiceNumber,
          totalFormatted: totalPaid,
          pdfBase64,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setSendError(
          json.error || "L'envoi par courriel a échoué. Tu peux réessayer."
        );
      } else {
        markInvoiceSent(activeInvoice.id);
        setConfirmSend(false);
        setSendSuccess(true);
      }
    } catch {
      setSendError("Erreur réseau lors de l'envoi. Réessaie.");
    } finally {
      setSending(false);
    }
  };

  const totalPaidCents = revenue.enteredAmountCents + revenue.tipCents;
  const hasTaxes = revenue.tpsCents > 0 || revenue.tvqCents > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-[#EAECE8] p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg text-[#111827]">
            {activeInvoice
              ? `Facture ${activeInvoice.invoiceNumber}`
              : "Créer la facture"}
          </h2>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#6B7280] hover:bg-[#F7F8F6] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Étape 1 : Formulaire minimaliste (Nom + Courriel facultatif) */}
        {!activeInvoice ? (
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="bg-[#F7F8F6] rounded-xl p-3.5 text-sm space-y-1">
              <p className="font-semibold text-[#111827]">
                {revenue.service} · {revenue.date}
              </p>
              <p className="text-xs text-[#6B7280]">
                Montant : {formatCents(revenue.enteredAmountCents)} · Pourboire :{" "}
                {formatCents(revenue.tipCents)} · Total :{" "}
                {formatCents(totalPaidCents)}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#374151]">
                Nom de la personne cliente *
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ex. Camille Tremblay"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EAECE8] text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#374151]">
                Courriel (facultatif — requis seulement pour l&apos;envoi)
              </label>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="cliente@exemple.com"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EAECE8] text-sm"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] rounded-xl bg-[#F7F8F6] text-[#4B5563] font-semibold text-sm cursor-pointer"
              >
                Plus tard
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-semibold text-sm cursor-pointer"
              >
                Créer la facture
              </button>
            </div>
          </form>
        ) : (
          /* Étape 2 : Aperçu de la facture + Télécharger / Partager / Envoyer / Annuler */
          <div className="space-y-4">
            {/* Carte Aperçu */}
            <div className="border border-[#EAECE8] rounded-2xl overflow-hidden bg-[#FAFAFA]">
              <div className="h-2 bg-[#94B432]" />
              <div className="p-4 space-y-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-base text-[#111827]">
                      {salon.salonName}
                    </p>
                    {salon.address && (
                      <p className="text-xs text-[#6B7280]">{salon.address}</p>
                    )}
                    {salon.phone && (
                      <p className="text-xs text-[#6B7280]">{salon.phone}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-xs text-[#5C7418]">
                      N° {activeInvoice.invoiceNumber}
                    </p>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#15803D]">
                      Payée
                    </span>
                  </div>
                </div>

                <div className="border-t border-[#EAECE8] pt-2.5 flex justify-between text-xs text-[#6B7280]">
                  <span>
                    Client(e) :{" "}
                    <strong className="text-[#111827]">
                      {activeInvoice.clientName}
                    </strong>
                  </span>
                  <span>Service : {revenue.date}</span>
                </div>

                <div className="bg-white rounded-xl border border-[#EAECE8] p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-medium text-[#111827]">
                      {revenue.service}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatCents(revenue.preTaxCents)}
                    </span>
                  </div>
                  {hasTaxes && (
                    <>
                      <div className="flex justify-between text-xs text-[#6B7280]">
                        <span>
                          TPS (5 %){salon.tpsNumber ? ` · ${salon.tpsNumber}` : ""}
                        </span>
                        <span className="tabular-nums">
                          {formatCents(revenue.tpsCents)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-[#6B7280]">
                        <span>
                          TVQ (9,975 %)
                          {salon.tvqNumber ? ` · ${salon.tvqNumber}` : ""}
                        </span>
                        <span className="tabular-nums">
                          {formatCents(revenue.tvqCents)}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between text-xs text-[#6B7280]">
                    <span>Pourboire</span>
                    <span className="tabular-nums">
                      {formatCents(revenue.tipCents)}
                    </span>
                  </div>
                  <div className="border-t border-[#EAECE8] pt-1.5 flex justify-between font-bold text-[#5C7418]">
                    <span>Total payé ({revenue.paymentMethod})</span>
                    <span className="tabular-nums">
                      {formatCents(totalPaidCents)}
                    </span>
                  </div>
                </div>

                {salon.thankYouNote && (
                  <p className="text-xs text-center text-[#6B7280] italic">
                    {salon.thankYouNote}
                  </p>
                )}

                {salon.showBookingOnInvoice && salon.bookingUrl && (
                  <div className="text-center pt-1">
                    <p className="text-[11px] font-semibold text-[#5C7418]">
                      Réserver ton prochain rendez-vous :
                    </p>
                    <p className="text-[11px] text-[#111827] break-all">
                      {salon.bookingUrl}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {sendSuccess && (
              <div className="flex items-center gap-2 rounded-xl bg-[#DCFCE7] px-3.5 py-2.5 text-xs font-semibold text-[#15803D]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Facture envoyée par courriel avec succès !</span>
              </div>
            )}

            {sendError && (
              <div className="flex items-start gap-2 rounded-xl bg-[#FEE2E2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{sendError}</span>
              </div>
            )}

            {/* Boutons PDF / Partager / Envoyer */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => downloadInvoicePdf(activeInvoice, revenue, salon)}
                className="min-h-[44px] px-4 rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Télécharger le PDF</span>
              </button>

              {canShare && (
                <button
                  onClick={handleShare}
                  className="min-h-[44px] px-4 rounded-xl bg-[#F3F8E4] text-[#5C7418] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="h-4 w-4" />
                  <span>Partager</span>
                </button>
              )}
            </div>

            {/* Envoi courriel avec confirmation */}
            {!confirmSend ? (
              <div className="space-y-2 border-t border-[#EAECE8] pt-3">
                <label className="block text-xs font-semibold text-[#374151]">
                  Courriel pour l&apos;envoi
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="cliente@exemple.com"
                    className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
                  />
                  <button
                    disabled={!clientEmail.trim()}
                    onClick={() => setConfirmSend(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#111827] disabled:opacity-40 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="h-4 w-4" />
                    <span>Envoyer</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#F3F8E4] border border-[#DCE7B9] p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-[#111827]">
                  Confirmer l&apos;envoi à <strong>{clientEmail}</strong> ?
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setConfirmSend(false)}
                    className="flex-1 min-h-[44px] rounded-xl bg-white border border-[#EAECE8] text-xs font-semibold cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    disabled={sending}
                    onClick={handleSendEmail}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#94B432] text-white text-xs font-semibold cursor-pointer"
                  >
                    {sending ? "Envoi…" : "Confirmer l'envoi"}
                  </button>
                </div>
              </div>
            )}

            {/* Annuler la facture (immuabilité) */}
            {!confirmCancel ? (
              <button
                onClick={() => setConfirmCancel(true)}
                className="w-full min-h-[44px] rounded-xl text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]/50 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>Annuler cette facture</span>
              </button>
            ) : (
              <div className="rounded-xl bg-[#FEE2E2] p-3.5 space-y-2">
                <p className="text-xs font-semibold text-[#B91C1C]">
                  Annuler la facture {activeInvoice.invoiceNumber} ? Elle sera
                  conservée avec la mention « Annulée » et son numéro ne sera
                  pas réutilisé.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setConfirmCancel(false)}
                    className="flex-1 min-h-[44px] rounded-xl bg-white text-xs font-semibold cursor-pointer"
                  >
                    Garder
                  </button>
                  <button
                    onClick={() => {
                      cancelInvoice(activeInvoice.id);
                      setConfirmCancel(false);
                    }}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirmer l&apos;annulation
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
