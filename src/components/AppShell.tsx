"use client";

import React from "react";
import {
  Home,
  LayoutDashboard,
  TrendingUp,
  Receipt,
  CalendarRange,
  CalendarCheck,
  Settings,
  Scissors,
} from "lucide-react";
import { useAppStore } from "@/lib/store";

export type TabKey =
  | "home"
  | "dashboard"
  | "bookings"
  | "revenues"
  | "expenses"
  | "annual"
  | "settings";

interface AppShellProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  children: React.ReactNode;
}

export function AppShell({ activeTab, onSelectTab, children }: AppShellProps) {
  const { activeAccount, accounts, switchAccount } = useAppStore();

  // Ordinateur : commence par Tableau de bord, puis Accueil, Réservations, Revenus, Dépenses, Sommaire annuel
  const desktopNav: { key: TabKey; label: string; Icon: typeof Home }[] = [
    { key: "dashboard", label: "Tableau de bord", Icon: LayoutDashboard },
    { key: "home", label: "Accueil", Icon: Home },
    { key: "bookings", label: "Réservations", Icon: CalendarCheck },
    { key: "revenues", label: "Revenus", Icon: TrendingUp },
    { key: "expenses", label: "Dépenses", Icon: Receipt },
    { key: "annual", label: "Sommaire annuel", Icon: CalendarRange },
  ];

  // Téléphone : 5 boutons : Accueil, Réservations, Revenus, Dépenses, Tableau
  const mobileNav: { key: TabKey; label: string; Icon: typeof Home }[] = [
    { key: "home", label: "Accueil", Icon: Home },
    { key: "bookings", label: "Réservations", Icon: CalendarCheck },
    { key: "revenues", label: "Revenus", Icon: TrendingUp },
    { key: "expenses", label: "Dépenses", Icon: Receipt },
    { key: "dashboard", label: "Tableau", Icon: LayoutDashboard },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#111827] flex flex-col lg:flex-row">
      {/* Barre latérale ordinateur */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#FAFAFA] border-r border-[#EAECE8] px-4 py-6 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <div className="h-10 w-10 rounded-full bg-[#94B432] text-white flex items-center justify-center font-bold shadow-xs">
              <Scissors className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-base leading-tight text-[#111827] truncate">
                Ma Chaise
              </p>
              <p className="text-xs text-[#6B7280] truncate">
                {activeAccount.salon.salonName}
              </p>
            </div>
          </div>

          <nav className="space-y-1">
            {desktopNav.map((item) => {
              const Icon = item.Icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => onSelectTab(item.key)}
                  className={`w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-white text-[#111827] shadow-xs border border-[#EAECE8]"
                      : "text-[#4B5563] hover:bg-white/60"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      active ? "text-[#94B432]" : "text-[#6B7280]"
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          onClick={() => onSelectTab("settings")}
          className={`w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium transition-colors cursor-pointer ${
            activeTab === "settings"
              ? "bg-white text-[#111827] shadow-xs border border-[#EAECE8]"
              : "text-[#4B5563] hover:bg-white/60"
          }`}
        >
          <Settings
            className={`h-4 w-4 ${
              activeTab === "settings" ? "text-[#94B432]" : "text-[#6B7280]"
            }`}
          />
          <span>Réglages</span>
        </button>
      </aside>

      {/* Contenu principal */}
      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col min-h-screen">
        <header className="sticky top-0 z-20 bg-[#F7F8F6]/90 backdrop-blur-md border-b border-[#EAECE8] px-4 lg:px-8 py-2.5">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 lg:hidden min-w-0">
              <div className="h-8 w-8 rounded-full bg-[#94B432] text-white flex items-center justify-center shrink-0">
                <Scissors className="h-4 w-4" />
              </div>
              <span className="font-bold text-sm text-[#111827] truncate">
                Ma Chaise
              </span>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <select
                aria-label="Changer de compte"
                value={activeAccount.id}
                onChange={(e) => switchAccount(e.target.value)}
                className="min-h-[44px] max-w-[155px] sm:max-w-none px-2.5 rounded-xl bg-white border border-[#EAECE8] text-base md:text-xs font-medium text-[#4B5563] cursor-pointer truncate"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>

              <button
                onClick={() => onSelectTab("settings")}
                aria-label="Réglages"
                className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  activeTab === "settings"
                    ? "bg-[#F3F8E4] border-[#94B432] text-[#5C7418]"
                    : "bg-white border-[#EAECE8] text-[#4B5563] hover:text-[#111827]"
                }`}
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 lg:px-8 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-10 max-w-5xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Barre de navigation mobile (5 boutons : Accueil, Réservations, Revenus, Dépenses, Tableau) */}
      <nav
        aria-label="Navigation principale"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#EAECE8] px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5">
          {mobileNav.map((item) => {
            const Icon = item.Icon;
            const active =
              activeTab === item.key ||
              (item.key === "dashboard" && activeTab === "annual");
            return (
              <button
                key={item.key}
                onClick={() => onSelectTab(item.key)}
                className={`flex flex-col items-center justify-center min-h-[58px] py-1.5 gap-1 text-[11px] leading-none font-medium transition-colors cursor-pointer ${
                  active ? "text-[#5C7418] font-semibold" : "text-[#6B7280]"
                }`}
              >
                <span
                  className={`px-2.5 py-0.5 rounded-full ${
                    active ? "bg-[#F3F8E4]" : ""
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      active ? "text-[#94B432]" : "text-[#6B7280]"
                    }`}
                  />
                </span>
                <span className="truncate max-w-[70px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
