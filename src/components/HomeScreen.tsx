"use client";

import React from "react";
import {
  Plus,
  Receipt,
  CheckCircle2,
  Circle,
  TrendingUp,
  ArrowRight,
  CalendarCheck,
} from "lucide-react";
import { classifyBookings, toTorontoDateStr, toTorontoTime24 } from "@/lib/bookings";
import { useAppStore } from "@/lib/store";
import { todayInToronto } from "@/lib/dates";
import { formatCents } from "@/lib/format";

interface HomeScreenProps {
  onAddRevenue: () => void;
  onAddExpense: () => void;
  onOpenSettings: () => void;
  onOpenRevenues: () => void;
  onOpenExpenses: () => void;
  onOpenBookings: () => void;
}

export function HomeScreen({
  onAddRevenue,
  onAddExpense,
  onOpenSettings,
  onOpenRevenues,
  onOpenExpenses,
  onOpenBookings,
}: HomeScreenProps) {
  const { activeAccount } = useAppStore();
  const { salon, revenues, expenses, bookings } = activeAccount;

  const { today: todayBkgs, upcoming: upcomingBkgs, toConfirm: toConfirmBkgs } =
    classifyBookings(bookings ?? []);
  const nextBooking = todayBkgs[0] ?? upcomingBkgs[0] ?? null;

  const [todayStr, setTodayStr] = React.useState("");
  React.useEffect(() => {
    setTodayStr(todayInToronto());
  }, []);
  const currentMonthPrefix = todayStr ? todayStr.slice(0, 7) : "";

  const receivedTodayCents = todayStr
    ? revenues
        .filter((r) => r.date === todayStr)
        .reduce((sum, r) => sum + r.preTaxCents + r.tipCents, 0)
    : 0;

  const receivedMonthCents = currentMonthPrefix
    ? revenues
        .filter((r) => r.date.startsWith(currentMonthPrefix))
        .reduce((sum, r) => sum + r.preTaxCents + r.tipCents, 0)
    : 0;

  // 5 dernières entrées (revenus et dépenses confondus)
  type CombinedEntry =
    | {
        kind: "rev";
        id: string;
        date: string;
        title: string;
        subtitle: string;
        amountCents: number;
      }
    | {
        kind: "exp";
        id: string;
        date: string;
        title: string;
        subtitle: string;
        amountCents: number;
      };

  const combined: CombinedEntry[] = [
    ...revenues.map((r) => ({
      kind: "rev" as const,
      id: r.id,
      date: r.date,
      title: r.service,
      subtitle: `${r.paymentMethod}${
        r.tipCents > 0 ? ` · Pourboire ${formatCents(r.tipCents)}` : ""
      }`,
      amountCents: r.preTaxCents + r.tipCents,
    })),
    ...expenses.map((e) => ({
      kind: "exp" as const,
      id: e.id,
      date: e.date,
      title: e.description || e.category,
      subtitle: e.category,
      amountCents: e.amountCents,
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const hasSalonInfo = Boolean(salon.salonName.trim() && salon.email.trim());
  const hasRevenue = revenues.length > 0;
  const hasExpense = expenses.length > 0;
  const showChecklist = !hasRevenue || !hasExpense;

  return (
    <div className="space-y-5">
      {/* Bonjour + Nom du salon enregistré */}
      <div>
        <h1 className="text-2xl font-bold text-[#111827]">
          Bonjour {salon.salonName || salon.firstName || "à toi"}
        </h1>
        {salon.firstName && (
          <p className="text-sm text-[#6B7280]">{salon.firstName}</p>
        )}
      </div>

      {/* Deux gros boutons d'action */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={onAddRevenue}
          className="min-h-[58px] px-5 rounded-2xl bg-[#94B432] hover:bg-[#83A129] text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="h-5 w-5" />
          <span>Ajouter un revenu</span>
        </button>

        <button
          onClick={onAddExpense}
          className="min-h-[58px] px-5 rounded-2xl bg-[#F3F8E4] hover:bg-[#E7F0CC] border border-[#DCE7B9] text-[#5C7418] font-bold text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
        >
          <Receipt className="h-5 w-5" />
          <span>Ajouter une dépense</span>
        </button>
      </div>

      {/* Reçu aujourd'hui et ce mois-ci */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">
            Reçu aujourd&apos;hui
          </p>
          <p className="text-2xl font-bold text-[#111827] tabular-nums">
            {formatCents(receivedTodayCents)}
          </p>
        </div>

        <div className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">
            Reçu ce mois-ci
          </p>
          <p className="text-2xl font-bold text-[#15803D] tabular-nums">
            {formatCents(receivedMonthCents)}
          </p>
        </div>
      </div>

      {/* Prochain rendez-vous & Rendez-vous à confirmer */}
      {(nextBooking || toConfirmBkgs.length > 0) && (
        <button
          onClick={onOpenBookings}
          className="w-full bg-white border border-[#EAECE8] hover:border-[#94B432] rounded-2xl p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#F3F8E4] text-[#5C7418] flex items-center justify-center shrink-0">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              {nextBooking ? (
                <>
                  <p className="text-xs font-medium text-[#6B7280]">
                    Prochain rendez-vous
                  </p>
                  <p className="font-bold text-sm text-[#111827] truncate">
                    {nextBooking.title} · {toTorontoDateStr(nextBooking.startsAt)}{" "}
                    à {toTorontoTime24(nextBooking.startsAt)}
                  </p>
                </>
              ) : (
                <p className="font-bold text-sm text-[#111827]">
                  Rendez-vous synchronisés
                </p>
              )}
              {toConfirmBkgs.length > 0 && (
                <p className="text-xs font-semibold text-[#92400E] mt-0.5">
                  {toConfirmBkgs.length} rendez-vous à confirmer
                </p>
              )}
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-[#6B7280] shrink-0" />
        </button>
      )}

      {/* 3 étapes pour un nouveau compte */}
      {showChecklist && (
        <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-base text-[#111827]">
            Pour bien démarrer (3 étapes)
          </h2>
          <div className="space-y-2">
            <button
              onClick={onOpenSettings}
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#F7F8F6] hover:bg-[#EFEFEA] flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm font-medium text-[#111827]">
                {hasSalonInfo ? (
                  <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0" />
                ) : (
                  <Circle className="h-5 w-5 text-[#94B432] shrink-0" />
                )}
                1. Compléter les infos du salon
              </span>
              <ArrowRight className="h-4 w-4 text-[#6B7280] shrink-0" />
            </button>

            <button
              onClick={onAddRevenue}
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#F7F8F6] hover:bg-[#EFEFEA] flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm font-medium text-[#111827]">
                {hasRevenue ? (
                  <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0" />
                ) : (
                  <Circle className="h-5 w-5 text-[#94B432] shrink-0" />
                )}
                2. Ajouter un premier revenu
              </span>
              <ArrowRight className="h-4 w-4 text-[#6B7280] shrink-0" />
            </button>

            <button
              onClick={onAddExpense}
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#F7F8F6] hover:bg-[#EFEFEA] flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm font-medium text-[#111827]">
                {hasExpense ? (
                  <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0" />
                ) : (
                  <Circle className="h-5 w-5 text-[#94B432] shrink-0" />
                )}
                3. Ajouter une première dépense
              </span>
              <ArrowRight className="h-4 w-4 text-[#6B7280] shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* 5 dernières entrées */}
      <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base text-[#111827]">
            5 dernières entrées
          </h2>
          <div className="flex items-center gap-1 text-xs">
            <button
              onClick={onOpenRevenues}
              className="min-h-[44px] px-3 rounded-xl text-[#5C7418] font-semibold hover:bg-[#F3F8E4] cursor-pointer"
            >
              Revenus
            </button>
            <button
              onClick={onOpenExpenses}
              className="min-h-[44px] px-3 rounded-xl text-[#5C7418] font-semibold hover:bg-[#F3F8E4] cursor-pointer"
            >
              Dépenses
            </button>
          </div>
        </div>

        {combined.length === 0 ? (
          <p className="text-sm text-[#6B7280] py-4 text-center">
            Aucune entrée pour le moment. Commence avec un des deux boutons
            ci-dessus.
          </p>
        ) : (
          <div className="divide-y divide-[#EAECE8]">
            {combined.map((item) => (
              <div
                key={item.id}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                      item.kind === "rev"
                        ? "bg-[#DCFCE7] text-[#15803D]"
                        : "bg-[#F3F4F6] text-[#4B5563]"
                    }`}
                  >
                    {item.kind === "rev" ? (
                      <TrendingUp className="h-4 w-4" />
                    ) : (
                      <Receipt className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#111827] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#6B7280] truncate">
                      {item.date} · {item.subtitle}
                    </p>
                  </div>
                </div>
                <p
                  className={`font-bold text-sm tabular-nums shrink-0 ${
                    item.kind === "rev" ? "text-[#15803D]" : "text-[#111827]"
                  }`}
                >
                  {item.kind === "rev" ? "+" : "-"}
                  {formatCents(item.amountCents)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
