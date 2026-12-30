"use client";

import React, { useRef, useState } from "react";
import {
  Plus,
  CheckCircle2,
  AlertCircle,
  Trash2,
  X,
  Camera,
  Image as ImageIcon,
  FileText,
  Eye,
  RefreshCw,
} from "lucide-react";
import { ExpenseEntry, ReceiptAttachment } from "@/lib/finance";
import { canAccessReceipt, processReceiptFile } from "@/lib/receipts";
import { DEFAULT_EXPENSE_CATEGORIES, useAppStore } from "@/lib/store";
import { todayInToronto } from "@/lib/dates";
import { formatCents } from "@/lib/format";
import { MileageSection } from "./MileageSection";

interface ExpensesScreenProps {
  initialOpenAdd?: boolean;
  onConsumedOpenAdd?: () => void;
}

function parseDollarsToCents(val: string): number {
  const normalized = val.replace(",", ".").replace(/[^0-9.]/g, "");
  const num = Number.parseFloat(normalized);
  if (Number.isNaN(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function ExpensesScreen({
  initialOpenAdd,
  onConsumedOpenAdd,
}: ExpensesScreenProps) {
  const { activeAccount, addExpense, updateExpense, deleteExpense } =
    useAppStore();
  const { expenses } = activeAccount;

  const [subMode, setSubMode] = useState<"expenses" | "mileage">("expenses");
  const [filterMissing, setFilterMissing] = useState(false);
  const [formOpen, setFormOpen] = useState(Boolean(initialOpenAdd));
  const [date, setDate] = useState(() => todayInToronto());
  const [category, setCategory] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [amountStr, setAmountStr] = useState("");
  const [pendingReceipt, setPendingReceipt] =
    useState<ReceiptAttachment | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [lastFailedFile, setLastFailedFile] = useState<File | null>(null);

  const [viewerExpense, setViewerExpense] = useState<ExpenseEntry | null>(null);
  const [confirmDeleteReceipt, setConfirmDeleteReceipt] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (initialOpenAdd) {
      setFormOpen(true);
      onConsumedOpenAdd?.();
    }
  }, [initialOpenAdd, onConsumedOpenAdd]);

  const handleFileSelected = async (
    file: File | undefined,
    targetExpense?: ExpenseEntry
  ) => {
    if (!file) return;
    setReceiptError(null);
    setLastFailedFile(null);
    try {
      const processed = await processReceiptFile(file, activeAccount.id);
      if (targetExpense) {
        updateExpense(targetExpense.id, {
          date: targetExpense.date,
          category: targetExpense.category,
          description: targetExpense.description,
          amountCents: targetExpense.amountCents,
          hasReceipt: true,
          receipt: processed,
        });
        setViewerExpense({
          ...targetExpense,
          hasReceipt: true,
          receipt: processed,
        });
      } else {
        setPendingReceipt(processed);
      }
    } catch (err) {
      setLastFailedFile(file);
      setReceiptError(
        err instanceof Error
          ? err.message
          : "Impossible de joindre ce reçu. La dépense est conservée."
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = parseDollarsToCents(amountStr);
    if (amountCents <= 0) return;

    addExpense({
      date,
      category,
      description: description.trim() || category,
      amountCents,
      hasReceipt: Boolean(pendingReceipt),
      receipt: pendingReceipt,
    });
    setFormOpen(false);
    setDescription("");
    setAmountStr("");
    setPendingReceipt(null);
    setReceiptError(null);
    setLastFailedFile(null);
  };

  const handleDeleteReceipt = (exp: ExpenseEntry) => {
    updateExpense(exp.id, {
      date: exp.date,
      category: exp.category,
      description: exp.description,
      amountCents: exp.amountCents,
      hasReceipt: false,
      receipt: null,
    });
    setConfirmDeleteReceipt(false);
    setViewerExpense(null);
  };

  const missingCount = expenses.filter(
    (e) => !e.receipt && !e.hasReceipt
  ).length;

  const sorted = [...expenses]
    .filter((e) => (!filterMissing ? true : !e.receipt && !e.hasReceipt))
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-4">
      {/* Choix bien visible en haut : Dépenses / Kilométrage */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-[#EAECE8] rounded-xl p-1">
          <button
            type="button"
            onClick={() => setSubMode("expenses")}
            className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold cursor-pointer ${
              subMode === "expenses"
                ? "bg-[#94B432] text-white"
                : "text-[#4B5563]"
            }`}
          >
            Dépenses
          </button>
          <button
            type="button"
            onClick={() => setSubMode("mileage")}
            className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold cursor-pointer ${
              subMode === "mileage"
                ? "bg-[#94B432] text-white"
                : "text-[#4B5563]"
            }`}
          >
            Kilométrage
          </button>
        </div>
      </div>

      {subMode === "mileage" ? (
        <MileageSection />
      ) : (
        <>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">Dépenses</h1>
          <p className="text-sm text-[#6B7280]">
            Garde toujours tes reçus pour ton comptable
          </p>
        </div>

        <button
          onClick={() => {
            setReceiptError(null);
            setPendingReceipt(null);
            setDate(todayInToronto());
            setFormOpen(true);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Ajouter</span>
        </button>
      </div>

      {/* Filtre Reçus manquants */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setFilterMissing(false)}
          className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer ${
            !filterMissing
              ? "bg-[#111827] text-white border-[#111827]"
              : "bg-white text-[#4B5563] border-[#EAECE8]"
          }`}
        >
          Toutes ({expenses.length})
        </button>
        <button
          onClick={() => setFilterMissing(true)}
          className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer ${
            filterMissing
              ? "bg-[#B91C1C] text-white border-[#B91C1C]"
              : "bg-white text-[#B91C1C] border-[#EAECE8]"
          }`}
        >
          Reçus manquants ({missingCount})
        </button>
      </div>

      {receiptError && !formOpen && (
        <div className="rounded-2xl bg-[#FEE2E2] border border-[#FECACA] p-3.5 flex items-center justify-between gap-3 text-xs text-[#B91C1C]">
          <span>{receiptError}</span>
          {lastFailedFile && (
            <button
              onClick={() => handleFileSelected(lastFailedFile, viewerExpense ?? undefined)}
              className="min-h-[36px] px-3 rounded-lg bg-white font-semibold text-[#B91C1C] flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Réessayer
            </button>
          )}
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-8 text-center space-y-2">
          <p className="font-semibold text-[#111827]">
            {filterMissing
              ? "Aucun reçu manquant"
              : "Aucune dépense inscrite"}
          </p>
          <p className="text-sm text-[#6B7280]">
            {filterMissing
              ? "Tous tes reçus sont bien joints !"
              : "Appuie sur « Ajouter » pour enregistrer un achat ou un loyer."}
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
                  <th className="px-3 py-3">Catégorie</th>
                  <th className="px-3 py-3">Description</th>
                  <th className="px-3 py-3">Reçu</th>
                  <th className="px-3 py-3 text-right">Montant</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECE8]">
                {sorted.map((exp) => {
                  const hasJoined = Boolean(exp.receipt) || exp.hasReceipt;
                  return (
                    <tr key={exp.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-3 py-3 text-[#4B5563] tabular-nums whitespace-nowrap">
                        {exp.date}
                      </td>
                      <td className="px-3 py-3 text-[#4B5563]">
                        {exp.category}
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#111827] max-w-[140px] xl:max-w-[240px] truncate">
                        {exp.description}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            hasJoined ? "text-[#15803D]" : "text-[#B91C1C]"
                          }
                        >
                          {hasJoined ? "Reçu joint" : "Reçu manquant"}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-[#111827] tabular-nums whitespace-nowrap">
                        {formatCents(exp.amountCents)}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setConfirmDeleteReceipt(false);
                              setReceiptError(null);
                              setViewerExpense(exp);
                            }}
                            className="min-h-[38px] px-3 rounded-xl bg-[#F3F8E4] text-[#5C7418] text-xs font-semibold cursor-pointer"
                          >
                            {exp.receipt ? "Voir le reçu" : "Ajouter le reçu"}
                          </button>
                          <button
                            onClick={() => deleteExpense(exp.id)}
                            aria-label="Supprimer la dépense"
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
          {sorted.map((exp) => {
            const hasJoined = Boolean(exp.receipt) || exp.hasReceipt;
            return (
              <div
                key={exp.id}
                className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold text-base text-[#111827] truncate">
                      {exp.description}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {exp.date} · {exp.category}
                    </p>
                  </div>
                  <p className="font-bold text-base text-[#111827] tabular-nums shrink-0">
                    {formatCents(exp.amountCents)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {hasJoined ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Reçu joint
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] bg-[#FEE2E2] px-2.5 py-1 rounded-full">
                      <AlertCircle className="h-3.5 w-3.5" /> Reçu manquant
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setConfirmDeleteReceipt(false);
                        setReceiptError(null);
                        setViewerExpense(exp);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#F3F8E4] text-[#5C7418] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{exp.receipt ? "Voir le reçu" : "Ajouter le reçu"}</span>
                    </button>
                    <button
                      onClick={() => deleteExpense(exp.id)}
                      aria-label="Supprimer la dépense"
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

      {/* Inputs cachés pour photo, image et PDF */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          handleFileSelected(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/heic,image/heif"
        className="hidden"
        onChange={(e) => {
          handleFileSelected(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          handleFileSelected(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/heic,image/heif,application/pdf"
        className="hidden"
        onChange={(e) => {
          if (viewerExpense) {
            handleFileSelected(e.target.files?.[0], viewerExpense);
          }
          e.target.value = "";
        }}
      />

      {/* Modale Ajout dépense (plein écran sur téléphone, 1 champ/ligne) */}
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
                  Ajouter une dépense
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
                  Montant ($)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="75,00"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Catégorie
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base bg-white"
                >
                  {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex. Mèches pour tresses"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              {/* Section Ajouter le reçu (facultatif) */}
              <div className="bg-[#F7F8F6] rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111827]">
                    Ajouter le reçu (facultatif)
                  </span>
                  <span className="text-[11px] text-[#6B7280]">
                    JPG, PNG, HEIC, PDF · max 10 Mo
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[44px] px-2 rounded-xl bg-white border border-[#EAECE8] text-xs font-semibold text-[#111827] flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <Camera className="h-4 w-4 text-[#94B432]" />
                    <span>Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="min-h-[44px] px-2 rounded-xl bg-white border border-[#EAECE8] text-xs font-semibold text-[#111827] flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <ImageIcon className="h-4 w-4 text-[#94B432]" />
                    <span>Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="min-h-[44px] px-2 rounded-xl bg-white border border-[#EAECE8] text-xs font-semibold text-[#111827] flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <FileText className="h-4 w-4 text-[#94B432]" />
                    <span>PDF</span>
                  </button>
                </div>

                {pendingReceipt && (
                  <div className="flex items-center justify-between bg-[#DCFCE7] text-[#15803D] rounded-xl px-3 py-2 text-xs font-semibold">
                    <span className="truncate">{pendingReceipt.originalName}</span>
                    <button
                      type="button"
                      onClick={() => setPendingReceipt(null)}
                      className="ml-2 underline shrink-0 cursor-pointer"
                    >
                      Retirer
                    </button>
                  </div>
                )}

                {receiptError && (
                  <div className="bg-[#FEE2E2] text-[#B91C1C] rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2">
                    <span>{receiptError}</span>
                    {lastFailedFile && (
                      <button
                        type="button"
                        onClick={() => handleFileSelected(lastFailedFile)}
                        className="underline font-semibold shrink-0 cursor-pointer"
                      >
                        Réessayer
                      </button>
                    )}
                  </div>
                )}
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

      {/* Modale Voir / Remplacer / Supprimer le reçu */}
      {viewerExpense && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setViewerExpense(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#EAECE8] p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-base text-[#111827]">
                  Reçu — {viewerExpense.description}
                </h2>
                <p className="text-xs text-[#6B7280]">
                  {viewerExpense.date} · {formatCents(viewerExpense.amountCents)}
                </p>
              </div>
              <button
                onClick={() => setViewerExpense(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {viewerExpense.receipt &&
            canAccessReceipt(activeAccount.id, viewerExpense.receipt) ? (
              <div className="space-y-3">
                {viewerExpense.receipt.mimeType === "application/pdf" ? (
                  <iframe
                    src={viewerExpense.receipt.dataUrl}
                    title="Aperçu reçu PDF"
                    className="w-full h-72 rounded-xl border border-[#EAECE8]"
                  />
                ) : (
                  <img
                    src={viewerExpense.receipt.dataUrl}
                    alt={`Reçu ${viewerExpense.description}`}
                    className="w-full max-h-80 object-contain rounded-xl border border-[#EAECE8] bg-[#F7F8F6]"
                  />
                )}

                <div className="flex gap-2">
                  <button
                    onClick={() => replaceInputRef.current?.click()}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#F3F8E4] text-[#5C7418] font-semibold text-xs cursor-pointer"
                  >
                    Remplacer
                  </button>
                  <button
                    onClick={() => setConfirmDeleteReceipt(true)}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#FEE2E2] text-[#B91C1C] font-semibold text-xs cursor-pointer"
                  >
                    Supprimer le reçu
                  </button>
                </div>

                {confirmDeleteReceipt && (
                  <div className="rounded-xl bg-[#FEE2E2] p-3 space-y-2">
                    <p className="text-xs font-semibold text-[#B91C1C]">
                      Confirmer la suppression de ce reçu ? La dépense restera
                      enregistrée.
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setConfirmDeleteReceipt(false)}
                        className="flex-1 min-h-[40px] rounded-lg bg-white text-xs font-semibold cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        onClick={() => handleDeleteReceipt(viewerExpense)}
                        className="flex-1 min-h-[40px] rounded-lg bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 text-center py-4">
                <p className="text-sm text-[#6B7280]">
                  Aucun fichier joint pour cette dépense.
                </p>
                <button
                  onClick={() => replaceInputRef.current?.click()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#94B432] text-white font-semibold text-sm cursor-pointer"
                >
                  Ajouter un reçu (photo, image ou PDF)
                </button>
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
