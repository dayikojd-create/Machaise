"use client";

import React, { useState } from "react";
import {
  Download,
  ChevronRight,
  X,
  FileSpreadsheet,
  FolderArchive,
  AlertCircle,
  Calendar,
} from "lucide-react";
import { computePeriodSummary, computeYearSummary } from "@/lib/finance";
import {
  computeYearOdometerStats,
  formatKm,
  formatPercentOneDecimal,
} from "@/lib/mileage";
import { useAppStore } from "@/lib/store";
import { todayInToronto } from "@/lib/dates";
import { formatCents } from "@/lib/format";
import {
  downloadAccountantExcel,
  downloadAccountantZip,
} from "@/lib/accountant-xlsx";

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

const SHORT_MONTHS = [
  "Jan",
  "Fév",
  "Mar",
  "Avr",
  "Mai",
  "Jui",
  "Jul",
  "Aoû",
  "Sep",
  "Oct",
  "Nov",
  "Déc",
];

interface AnnualSummaryScreenProps {
  onSelectMonth: (year: number, month: number) => void;
  onBackToMonth: () => void;
}

export function AnnualSummaryScreen({
  onSelectMonth,
}: AnnualSummaryScreenProps) {
  const { activeAccount } = useAppStore();
  const { revenues, expenses, invoices, salon } = activeAccount;
  const mileageTrips = activeAccount.mileageTrips ?? [];
  const [startDate, setStartDate] = useState(
    () => `${todayInToronto().slice(0, 4)}-01-01`
  );
  const [endDate, setEndDate] = useState(
    () => `${todayInToronto().slice(0, 4)}-12-31`
  );
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedBarIdx, setSelectedBarIdx] = useState<number | null>(null);

  const from = startDate <= endDate ? startDate : endDate;
  const to = startDate <= endDate ? endDate : startDate;
  const displayYear =
    Number.parseInt(to.slice(0, 4), 10) ||
    Number(todayInToronto().slice(0, 4));

  // Totaux exacts sur la période choisie
  const periodSummary = computePeriodSummary(
    revenues,
    expenses,
    from,
    to,
    salon.taxReserveRateBps
  );

  // Détail mensuel filtré sur la période choisie
  const filteredRevs = revenues.filter((r) => r.date >= from && r.date <= to);
  const filteredExps = expenses.filter((e) => e.date >= from && e.date <= to);
  const yearBreakdown = computeYearSummary(
    filteredRevs,
    filteredExps,
    displayYear,
    salon.taxReserveRateBps
  );

  const missingReceiptsCount = filteredExps.filter((e) => !e.receipt).length;

  const maxBar = Math.max(
    100,
    ...yearBreakdown.months.map((m) =>
      Math.max(m.entriesCents, m.expensesCents)
    )
  );

  const showTaxes =
    salon.taxRegistered || periodSummary.taxesCollectedCents > 0;

  const yearOdo = activeAccount.odometers?.[displayYear];
  const odoStats = computeYearOdometerStats(mileageTrips, yearOdo, displayYear);

  return (
    <div className="space-y-5">
      {/* En-tête + Calendrier Du ... au ... + Export comptable */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">Sommaire annuel</h1>
          <p className="text-sm text-[#6B7280]">
            Du {from} au {to} · Touche un mois pour l&apos;ouvrir
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-2 bg-white border border-[#EAECE8] rounded-xl px-2.5 py-1.5">
            <Calendar className="h-4 w-4 text-[#94B432] shrink-0" />
            <label className="text-xs text-[#6B7280] font-medium">Du</label>
            <input
              type="date"
              aria-label="Date de début du sommaire"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-[34px] text-xs sm:text-sm font-semibold text-[#111827] bg-transparent cursor-pointer"
            />
            <label className="text-xs text-[#6B7280] font-medium">au</label>
            <input
              type="date"
              aria-label="Date de fin du sommaire"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-[34px] text-xs sm:text-sm font-semibold text-[#111827] bg-transparent cursor-pointer"
            />
          </div>

          <button
            onClick={() => setExportModalOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-semibold text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Fichier pour mon comptable</span>
          </button>
        </div>
      </div>

      {/* Totaux de la période */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-4">
          <p className="text-xs text-[#6B7280]">Entrées</p>
          <p className="text-lg font-bold text-[#111827] tabular-nums mt-1">
            {formatCents(periodSummary.entriesCents)}
          </p>
        </div>
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-4">
          <p className="text-xs text-[#6B7280]">Dépenses</p>
          <p className="text-lg font-bold text-[#111827] tabular-nums mt-1">
            {formatCents(periodSummary.expensesCents)}
          </p>
        </div>
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-4">
          <p className="text-xs text-[#6B7280]">Bénéfice</p>
          <p className="text-lg font-bold text-[#15803D] tabular-nums mt-1">
            {formatCents(periodSummary.profitCents)}
          </p>
        </div>
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-4">
          <p className="text-xs text-[#6B7280]">À mettre de côté</p>
          <p className="text-lg font-bold text-[#111827] tabular-nums mt-1">
            {formatCents(yearBreakdown.taxReserveCents)}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[#94B432] text-white p-4">
          <p className="text-xs text-white/90 font-semibold">Reste</p>
          <p className="text-lg font-bold tabular-nums mt-1">
            {formatCents(
              periodSummary.profitCents - yearBreakdown.taxReserveCents
            )}
          </p>
        </div>
      </div>

      {showTaxes && (
        <div className="bg-[#F3F8E4] border border-[#DCE7B9] rounded-2xl p-4 flex items-center justify-between">
          <span className="text-xs font-semibold text-[#5C7418]">
            Taxes perçues sur la période (à part)
          </span>
          <span className="text-base font-bold text-[#111827] tabular-nums">
            {formatCents(periodSummary.taxesCollectedCents)}
          </span>
        </div>
      )}

      {/* Odomètre & Kilométrage annuel (si début et fin inscrits) */}
      {odoStats.hasBoth && (
        <section className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-2">
          <h2 className="font-bold text-sm text-[#111827]">
            Kilométrage du véhicule ({displayYear})
          </h2>
          {odoStats.error ? (
            <p className="text-xs font-semibold text-[#B91C1C]">
              {odoStats.error}
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-xs text-[#6B7280]">Km totaux</p>
                <p className="font-bold text-[#111827] tabular-nums">
                  {odoStats.totalKm.toLocaleString("fr-CA")} km
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280]">Km professionnels</p>
                <p className="font-bold text-[#111827] tabular-nums">
                  {formatKm(odoStats.proTenthsKm)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280]">% professionnel</p>
                <p className="font-bold text-[#5C7418] tabular-nums">
                  {formatPercentOneDecimal(odoStats.proPercent)}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Graphique simple des entrées et dépenses par mois (valeurs au toucher) */}
      <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-base text-[#111827]">
            Entrées et dépenses par mois ({displayYear})
          </h2>
          {selectedBarIdx !== null && (
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#F3F8E4] text-[#5C7418] tabular-nums">
              {MONTH_NAMES[selectedBarIdx]} : +
              {formatCents(yearBreakdown.months[selectedBarIdx].entriesCents)} / -
              {formatCents(yearBreakdown.months[selectedBarIdx].expensesCents)}
            </span>
          )}
        </div>
        <div className="flex items-end justify-between gap-1 h-40 pt-2">
          {yearBreakdown.months.map((m, idx) => {
            const revH = Math.round((m.entriesCents / maxBar) * 100);
            const expH = Math.round((m.expensesCents / maxBar) * 100);
            const selected = selectedBarIdx === idx;
            return (
              <button
                type="button"
                key={idx}
                onClick={() => setSelectedBarIdx(selected ? null : idx)}
                className={`flex-1 flex flex-col items-center gap-1 h-full justify-end rounded-lg py-1 cursor-pointer transition-colors ${
                  selected ? "bg-[#F3F8E4]" : ""
                }`}
              >
                <div className="w-full flex items-end justify-center gap-0.5 h-28">
                  <div
                    style={{ height: `${Math.max(revH, 3)}%` }}
                    className="w-2 rounded-t-full bg-[#94B432]"
                  />
                  <div
                    style={{ height: `${Math.max(expH, 3)}%` }}
                    className="w-2 rounded-t-full bg-[#111827]/75"
                  />
                </div>
                <span className="text-[10px] font-medium text-[#6B7280]">
                  {SHORT_MONTHS[idx]}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-4 text-xs text-[#6B7280]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#94B432]" /> Entrées
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#111827]/75" />{" "}
            Dépenses
          </span>
        </div>
      </section>

      {/* Les 12 mois cliquables */}
      <section className="bg-white border border-[#EAECE8] rounded-2xl divide-y divide-[#EAECE8]">
        {yearBreakdown.months.map((m, idx) => (
          <button
            key={idx}
            onClick={() => onSelectMonth(displayYear, idx + 1)}
            className="w-full px-4 py-3.5 min-h-[56px] flex items-center justify-between gap-2 text-left hover:bg-[#F7F8F6] first:rounded-t-2xl last:rounded-b-2xl transition-colors cursor-pointer"
          >
            <div>
              <p className="font-bold text-sm text-[#111827]">
                {MONTH_NAMES[idx]}
              </p>
              <p className="text-xs text-[#6B7280] tabular-nums">
                Entrées {formatCents(m.entriesCents)} · Dépenses{" "}
                {formatCents(m.expensesCents)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right">
                <p className="text-xs text-[#6B7280]">Reste</p>
                <p className="font-bold text-sm text-[#111827] tabular-nums">
                  {formatCents(m.remainingCents)}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-[#6B7280]" />
            </div>
          </button>
        ))}
      </section>

      {/* Modale Export Comptable : Excel seulement ou Excel et reçus (ZIP) */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setExportModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#EAECE8] p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-[#111827]">
                Fichier pour mon comptable ({displayYear})
              </h2>
              <button
                onClick={() => setExportModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {missingReceiptsCount > 0 && (
              <div className="flex items-center gap-2 rounded-xl bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#92400E]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {missingReceiptsCount} reçu(s) manquant(s) sur cette période.
                  Tu peux quand même télécharger.
                </span>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                onClick={() => {
                  downloadAccountantExcel(
                    filteredRevs,
                    filteredExps,
                    invoices,
                    displayYear,
                    salon.taxReserveRateBps,
                    salon.salonName,
                    mileageTrips,
                    yearOdo
                  );
                  setExportModalOpen(false);
                }}
                className="w-full min-h-[52px] px-4 rounded-xl bg-[#F7F8F6] hover:bg-[#EAECE8]/60 text-[#111827] font-semibold text-sm flex items-center gap-3 cursor-pointer"
              >
                <FileSpreadsheet className="h-5 w-5 text-[#5C7418]" />
                <div className="text-left">
                  <p>Excel seulement</p>
                  <p className="text-xs font-normal text-[#6B7280]">
                    Tableau Excel avec Sommaire, Revenus et Dépenses
                  </p>
                </div>
              </button>

              <button
                onClick={async () => {
                  await downloadAccountantZip(
                    filteredRevs,
                    filteredExps,
                    invoices,
                    displayYear,
                    salon.taxReserveRateBps,
                    salon.salonName,
                    mileageTrips,
                    yearOdo
                  );
                  setExportModalOpen(false);
                }}
                className="w-full min-h-[52px] px-4 rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-semibold text-sm flex items-center gap-3 cursor-pointer"
              >
                <FolderArchive className="h-5 w-5" />
                <div className="text-left">
                  <p>Excel et reçus (ZIP)</p>
                  <p className="text-xs font-normal text-white/90">
                    Fichier Excel + dossier « Reçus » nommés clairement
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
