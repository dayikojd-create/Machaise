"use client";

import React, { useState } from "react";
import {
  Plus,
  FileText,
  Pencil,
  Trash2,
  AlertTriangle,
  X,
  CheckCircle2,
} from "lucide-react";
import {
  getActiveInvoiceForRevenue,
  PaymentMethod,
  RevenueEntry,
} from "@/lib/finance";
import {
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SERVICES,
  useAppStore,
} from "@/lib/store";
import { todayInToronto } from "@/lib/dates";
import { formatCents } from "@/lib/format";
import { InvoiceModal } from "./InvoiceModal";

interface RevenuesScreenProps {
  initialOpenAdd?: boolean;
  onConsumedOpenAdd?: () => void;
}

function parseDollarsToCents(val: string): number {
  const normalized = val.replace(",", ".").replace(/[^0-9.]/g, "");
  const num = Number.parseFloat(normalized);
  if (Number.isNaN(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function RevenuesScreen({
  initialOpenAdd,
  onConsumedOpenAdd,
}: RevenuesScreenProps) {
  const { activeAccount, addRevenue, updateRevenue, deleteRevenue } =
    useAppStore();
  const { revenues, invoices, salon } = activeAccount;

  const [formOpen, setFormOpen] = useState(Boolean(initialOpenAdd));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(() => todayInToronto());
  const [service, setService] = useState(DEFAULT_SERVICES[0]);
  const [amountStr, setAmountStr] = useState("");
  const [tipStr, setTipStr] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Interac");
  const [notes, setNotes] = useState("");

  const [postSaveRevenue, setPostSaveRevenue] = useState<RevenueEntry | null>(
    null
  );
  const [invoiceTarget, setInvoiceTarget] = useState<RevenueEntry | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialOpenAdd) {
      setEditingId(null);
      setFormOpen(true);
      onConsumedOpenAdd?.();
    }
  }, [initialOpenAdd, onConsumedOpenAdd]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    const enteredAmountCents = parseDollarsToCents(amountStr);
    const tipCents = parseDollarsToCents(tipStr);
    if (enteredAmountCents <= 0) return;

    if (editingId) {
      const res = updateRevenue(editingId, {
        date,
        service,
        enteredAmountCents,
        tipCents,
        paymentMethod,
        notes: notes.trim() || undefined,
      });
      if (!res.ok) {
        setActionError(res.error || "Modification impossible.");
        return;
      }
      setFormOpen(false);
      setEditingId(null);
    } else {
      const created = addRevenue({
        date,
        service,
        enteredAmountCents,
        tipCents,
        paymentMethod,
        notes: notes.trim() || undefined,
      });
      setFormOpen(false);
      setAmountStr("");
      setTipStr("0");
      setNotes("");
      setPostSaveRevenue(created);
    }
  };

  const startEdit = (rev: RevenueEntry) => {
    setActionError(null);
    const activeInv = getActiveInvoiceForRevenue(invoices, rev.id);
    if (activeInv) {
      setActionError(
        `Ce revenu est lié à la facture ${activeInv.invoiceNumber}. Annule d'abord cette facture pour le modifier.`
      );
      return;
    }
    setEditingId(rev.id);
    setDate(rev.date);
    setService(rev.service);
    setAmountStr((rev.enteredAmountCents / 100).toFixed(2));
    setTipStr((rev.tipCents / 100).toFixed(2));
    setPaymentMethod(rev.paymentMethod);
    setNotes(rev.notes || "");
    setFormOpen(true);
  };

  const handleDelete = (rev: RevenueEntry) => {
    setActionError(null);
    const res = deleteRevenue(rev.id);
    if (!res.ok) {
      setActionError(res.error || "Suppression impossible.");
    }
  };

  const sorted = [...revenues].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">Revenus</h1>
          <p className="text-sm text-[#6B7280]">
            {salon.taxRegistered
              ? "Taxes TPS/TVQ incluses dans le montant saisi"
              : "Montants sans taxes"}
          </p>
        </div>

        <button
          onClick={() => {
            setEditingId(null);
            setActionError(null);
            setDate(todayInToronto());
            setFormOpen(true);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Ajouter</span>
        </button>
      </div>

      {actionError && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] px-4 py-3 text-xs sm:text-sm font-medium text-[#B91C1C]">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Invite après enregistrement : Créer la facture / Plus tard */}
      {postSaveRevenue && (
        <div className="bg-[#F3F8E4] border border-[#DCE7B9] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0" />
            <p className="text-sm font-semibold text-[#111827]">
              Revenu enregistré ({postSaveRevenue.service}) ! Veux-tu créer la
              facture ?
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setPostSaveRevenue(null)}
              className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#EAECE8] text-xs font-semibold text-[#4B5563] cursor-pointer"
            >
              Plus tard
            </button>
            <button
              onClick={() => {
                setInvoiceTarget(postSaveRevenue);
                setPostSaveRevenue(null);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#94B432] text-white text-xs font-semibold cursor-pointer"
            >
              Créer la facture
            </button>
          </div>
        </div>
      )}

      {/* Liste des revenus */}
      {sorted.length === 0 ? (
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-8 text-center space-y-3">
          <p className="font-semibold text-[#111827]">Aucun revenu inscrit</p>
          <p className="text-sm text-[#6B7280]">
            Appuie sur « Ajouter » pour enregistrer ta première cliente.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Vue Tableau simple sur ordinateur (1024px+) */}
          <div className="hidden lg:block bg-white border border-[#EAECE8] rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F8F6] text-xs font-semibold text-[#6B7280] border-b border-[#EAECE8]">
                <tr>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Service</th>
                  <th className="px-3 py-3">Paiement</th>
                  <th className="px-3 py-3">Facture</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECE8]">
                {sorted.map((rev) => {
                  const activeInv = getActiveInvoiceForRevenue(invoices, rev.id);
                  return (
                    <tr key={rev.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-3 py-3 text-[#4B5563] tabular-nums whitespace-nowrap">
                        {rev.date}
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#111827] max-w-[150px] xl:max-w-[240px] truncate">
                        {rev.service}
                      </td>
                      <td className="px-3 py-3 text-[#4B5563]">
                        {rev.paymentMethod}
                      </td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap">
                        {activeInv
                          ? `${
                              activeInv.status === "sent"
                                ? "Envoyée"
                                : "Créée"
                            } (${activeInv.invoiceNumber})`
                          : "Sans facture"}
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-[#15803D] tabular-nums whitespace-nowrap">
                        {formatCents(rev.preTaxCents + rev.tipCents)}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setInvoiceTarget(rev)}
                            className="min-h-[38px] px-3 rounded-xl bg-[#F3F8E4] text-[#5C7418] text-xs font-semibold cursor-pointer"
                          >
                            {activeInv ? "Facture" : "Créer facture"}
                          </button>
                          <button
                            onClick={() => startEdit(rev)}
                            aria-label="Modifier"
                            className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F7F8F6] text-[#4B5563] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(rev)}
                            aria-label="Supprimer"
                            className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F7F8F6] text-[#B91C1C] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Vue Cartes sur téléphone et tablette (< 1024px) */}
          <div className="lg:hidden space-y-3">
          {sorted.map((rev) => {
            const activeInv = getActiveInvoiceForRevenue(invoices, rev.id);
            const cancelledInvs = invoices.filter(
              (i) => i.revenueId === rev.id && i.status === "cancelled"
            );

            let invBadge = (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3F4F6] text-[#4B5563]">
                Sans facture
              </span>
            );
            if (activeInv?.status === "created") {
              invBadge = (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E0F2FE] text-[#075985]">
                  Facture créée ({activeInv.invoiceNumber})
                </span>
              );
            } else if (activeInv?.status === "sent") {
              invBadge = (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D]">
                  Facture envoyée ({activeInv.invoiceNumber})
                </span>
              );
            }

            return (
              <div
                key={rev.id}
                className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-base text-[#111827]">
                      {rev.service}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {rev.date} · {rev.paymentMethod}
                      {rev.tipCents > 0
                        ? ` · Pourboire ${formatCents(rev.tipCents)}`
                        : ""}
                    </p>
                    {rev.taxRegisteredAtCreation && (
                      <p className="text-[11px] text-[#6B7280] mt-0.5">
                        HT {formatCents(rev.preTaxCents)} · TPS{" "}
                        {formatCents(rev.tpsCents)} · TVQ{" "}
                        {formatCents(rev.tvqCents)}
                      </p>
                    )}
                  </div>
                  <p className="font-bold text-base text-[#15803D] tabular-nums shrink-0">
                    {formatCents(rev.preTaxCents + rev.tipCents)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {invBadge}
                    {cancelledInvs.map((ci) => (
                      <span
                        key={ci.id}
                        className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEE2E2] text-[#B91C1C]"
                      >
                        {ci.invoiceNumber} Annulée
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setInvoiceTarget(rev)}
                      className="min-h-[44px] px-3 rounded-xl bg-[#F3F8E4] text-[#5C7418] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>{activeInv ? "Facture" : "Créer facture"}</span>
                    </button>
                    <button
                      onClick={() => startEdit(rev)}
                      aria-label="Modifier"
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F7F8F6] text-[#4B5563] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(rev)}
                      aria-label="Supprimer"
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F7F8F6] text-[#B91C1C] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* Modale Ajout / Modification revenu (plein écran sur téléphone, 1 champ/ligne) */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-white md:bg-black/40 flex flex-col md:items-center md:justify-center md:p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full h-full md:h-auto md:max-w-md bg-white md:rounded-2xl md:border md:border-[#EAECE8] flex flex-col justify-between md:shadow-xl overflow-y-auto"
          >
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#111827]">
                  {editingId ? "Modifier le revenu" : "Ajouter un revenu"}
                </h2>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Fermer"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#6B7280] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Service
                </label>
                <select
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base bg-white"
                >
                  {DEFAULT_SERVICES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Montant ($) {salon.taxRegistered ? "TTC" : ""}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="160,00"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Pourboire ($)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={tipStr}
                  onChange={(e) => setTipStr(e.target.value)}
                  placeholder="0,00"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Moyen de paiement
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["Interac", "Comptant", "Carte"] as const).map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`min-h-[44px] px-2 rounded-xl text-sm font-semibold border cursor-pointer transition-colors ${
                        paymentMethod === pm
                          ? "bg-[#94B432] text-white border-[#94B432]"
                          : "bg-white text-[#374151] border-[#EAECE8]"
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-[#EAECE8] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-bold text-base cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modale Facture */}
      {invoiceTarget && (
        <InvoiceModal
          revenue={invoiceTarget}
          activeInvoice={getActiveInvoiceForRevenue(invoices, invoiceTarget.id)}
          onClose={() => setInvoiceTarget(null)}
        />
      )}
    </div>
  );
}
