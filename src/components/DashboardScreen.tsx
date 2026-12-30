"use client";

import React from "react";
import { Info, Calendar } from "lucide-react";
import { computePeriodSummary } from "@/lib/finance";
import { useAppStore } from "@/lib/store";
import { formatCents } from "@/lib/format";

interface DashboardScreenProps {
  startDate: string;
  endDate: string;
  onChangeRange: (startDate: string, endDate: string) => void;
  onOpenAnnual: () => void;
}

export function DashboardScreen({
  startDate,
  endDate,
  onChangeRange,
  onOpenAnnual,
}: DashboardScreenProps) {
  const { activeAccount } = useAppStore();
  const { revenues, expenses, salon } = activeAccount;

  const summary = computePeriodSummary(
    revenues,
    expenses,
    startDate,
    endDate,
    salon.taxReserveRateBps
  );

  const showTaxesCollected =
    salon.taxRegistered || summary.taxesCollectedCents > 0;

  return (
    <div className="space-y-5">
      {/* En-tête + Sélecteur de période Du ... au ... */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">Tableau de bord</h1>
          <p className="text-sm text-[#6B7280]">
            Du {summary.startDate} au {summary.endDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-2 bg-white border border-[#EAECE8] rounded-xl px-2.5 py-1">
            <Calendar className="h-4 w-4 text-[#94B432] shrink-0" />
            <label className="text-xs text-[#6B7280] font-medium">Du</label>
            <input
              type="date"
              aria-label="Date de début"
              value={startDate}
              onChange={(e) => onChangeRange(e.target.value, endDate)}
              className="min-h-[44px] text-base md:text-sm font-semibold text-[#111827] bg-transparent cursor-pointer"
            />
            <label className="text-xs text-[#6B7280] font-medium">au</label>
            <input
              type="date"
              aria-label="Date de fin"
              value={endDate}
              onChange={(e) => onChangeRange(startDate, e.target.value)}
              className="min-h-[44px] text-base md:text-sm font-semibold text-[#111827] bg-transparent cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Entrées, dépenses et bénéfice en gros (1 col mobile, 2 cols tablette, 3 cols desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">Entrées</p>
          <p className="text-3xl font-bold text-[#111827] tabular-nums">
            {formatCents(summary.entriesCents)}
          </p>
        </div>

        <div className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">Dépenses</p>
          <p className="text-3xl font-bold text-[#111827] tabular-nums">
            {formatCents(summary.expensesCents)}
          </p>
        </div>

        <div className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">Bénéfice</p>
          <p
            className={`text-3xl font-bold tabular-nums ${
              summary.profitCents >= 0 ? "text-[#15803D]" : "text-[#B91C1C]"
            }`}
          >
            {formatCents(summary.profitCents)}
          </p>
        </div>
      </div>

      {/* À mettre de côté et reste (carte vedette) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280]">
              À mettre de côté ({Math.round(salon.taxReserveRateBps / 100)} %)
            </p>
            <p className="text-2xl font-bold text-[#111827] tabular-nums mt-1">
              {formatCents(summary.taxReserveCents)}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#94B432] text-white p-5 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/90">
              Ce qui me reste
            </p>
            <p className="text-3xl font-bold tabular-nums mt-1">
              {formatCents(summary.remainingCents)}
            </p>
          </div>
        </div>
      </div>

      {/* Taxes perçues à part si taxes activées */}
      {showTaxesCollected && (
        <div className="bg-[#F3F8E4] border border-[#DCE7B9] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#5C7418]">
              Taxes perçues sur la période (à part des revenus)
            </p>
            <p className="text-xs text-[#6B7280]">
              TPS + TVQ perçues pour Revenu Québec
            </p>
          </div>
          <p className="text-xl font-bold text-[#111827] tabular-nums">
            {formatCents(summary.taxesCollectedCents)}
          </p>
        </div>
      )}

      {/* Entrées par moyen de paiement + Dépenses par catégorie */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-base text-[#111827]">
            Entrées par moyen de paiement
          </h2>
          <div className="divide-y divide-[#EAECE8]">
            {(["Interac", "Comptant", "Carte"] as const).map((method) => (
              <div
                key={method}
                className="py-2.5 flex items-center justify-between text-sm"
              >
                <span className="text-[#4B5563] font-medium">{method}</span>
                <span className="font-bold text-[#111827] tabular-nums">
                  {formatCents(summary.byPaymentMethod[method] ?? 0)}
                </span>
              </div>
            ))}
            {(summary.byPaymentMethod.Autre ?? 0) > 0 && (
              <div className="py-2.5 flex items-center justify-between text-sm">
                <span className="text-[#4B5563] font-medium">Autre</span>
                <span className="font-bold text-[#111827] tabular-nums">
                  {formatCents(summary.byPaymentMethod.Autre)}
                </span>
              </div>
            )}
          </div>
        </section>

        <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-base text-[#111827]">
            Dépenses par catégorie
          </h2>
          {summary.expensesByCategory.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-4 text-center">
              Aucune dépense sur cette période.
            </p>
          ) : (
            <div className="divide-y divide-[#EAECE8]">
              {summary.expensesByCategory.map((cat) => (
                <div
                  key={cat.category}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <span className="text-[#4B5563] font-medium">
                    {cat.category}
                  </span>
                  <span className="font-bold text-[#111827] tabular-nums">
                    {formatCents(cat.amountCents)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Repère TPS et TVQ en petit (masqué si taxes activées) */}
      {!salon.taxRegistered && (
        <section className="bg-white border border-[#EAECE8] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B7280]">
          <div className="flex items-start sm:items-center gap-2">
            <Info className="h-4 w-4 text-[#94B432] shrink-0 mt-0.5 sm:mt-0" />
            <span>
              Repère TPS/TVQ (4 trimestres) :{" "}
              <strong className="text-[#111827] tabular-nums">
                {formatCents(summary.tpsBenchmark.totalServicesCents)}
              </strong>{" "}
              · Reste avant 30 000 $ :{" "}
              <strong className="text-[#111827] tabular-nums">
                {formatCents(summary.tpsBenchmark.remainingBefore30kCents)}
              </strong>
            </span>
          </div>
          <span className="text-[11px] text-[#9CA3AF]">
            Repère indicatif, pas un avis fiscal.
          </span>
        </section>
      )}
    </div>
  );
}
