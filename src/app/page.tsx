"use client";

import React, { useState, useSyncExternalStore } from "react";
import { getMonthRange, todayInToronto } from "@/lib/dates";
import { AppStoreProvider } from "@/lib/store";
import { AppShell, TabKey } from "@/components/AppShell";
import { HomeScreen } from "@/components/HomeScreen";
import { DashboardScreen } from "@/components/DashboardScreen";
import { BookingsScreen } from "@/components/BookingsScreen";
import { RevenuesScreen } from "@/components/RevenuesScreen";
import { ExpensesScreen } from "@/components/ExpensesScreen";
import { AnnualSummaryScreen } from "@/components/AnnualSummaryScreen";
import { SettingsScreen } from "@/components/SettingsScreen";

const noSubscription = () => () => {};
const noDateOnServer = () => "";

function MaChaiseApp() {
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  // Page générée d'avance : la date du jour n'est connue que dans le navigateur
  const today = useSyncExternalStore(
    noSubscription,
    todayInToronto,
    noDateOnServer
  );
  // Période choisie à la main ; sinon, le mois en cours
  const [chosenRange, setChosenRange] = useState<{
    start: string;
    end: string;
  } | null>(null);
  const range =
    chosenRange ??
    (today
      ? getMonthRange(Number(today.slice(0, 4)), Number(today.slice(5, 7)))
      : null);
  const [openAddRevenue, setOpenAddRevenue] = useState(false);
  const [openAddExpense, setOpenAddExpense] = useState(false);

  return (
    <AppShell activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === "home" && (
        <HomeScreen
          onAddRevenue={() => {
            setOpenAddRevenue(true);
            setActiveTab("revenues");
          }}
          onAddExpense={() => {
            setOpenAddExpense(true);
            setActiveTab("expenses");
          }}
          onOpenSettings={() => setActiveTab("settings")}
          onOpenRevenues={() => setActiveTab("revenues")}
          onOpenExpenses={() => setActiveTab("expenses")}
          onOpenBookings={() => setActiveTab("bookings")}
        />
      )}

      {activeTab === "dashboard" && range && (
        <DashboardScreen
          startDate={range.start}
          endDate={range.end}
          onChangeRange={(start, end) => setChosenRange({ start, end })}
          onOpenAnnual={() => setActiveTab("annual")}
        />
      )}

      {activeTab === "bookings" && <BookingsScreen />}

      {activeTab === "revenues" && (
        <RevenuesScreen
          initialOpenAdd={openAddRevenue}
          onConsumedOpenAdd={() => setOpenAddRevenue(false)}
        />
      )}

      {activeTab === "expenses" && (
        <ExpensesScreen
          initialOpenAdd={openAddExpense}
          onConsumedOpenAdd={() => setOpenAddExpense(false)}
        />
      )}

      {activeTab === "annual" && (
        <AnnualSummaryScreen
          onSelectMonth={(y, m) => {
            setChosenRange(getMonthRange(y, m));
            setActiveTab("dashboard");
          }}
          onBackToMonth={() => setActiveTab("dashboard")}
        />
      )}

      {activeTab === "settings" && <SettingsScreen />}
    </AppShell>
  );
}

export default function Page() {
  return (
    <AppStoreProvider>
      <MaChaiseApp />
    </AppStoreProvider>
  );
}
