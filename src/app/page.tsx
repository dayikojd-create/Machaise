"use client";

import React, { useState } from "react";
import { AppStoreProvider } from "@/lib/store";
import { AppShell, TabKey } from "@/components/AppShell";
import { HomeScreen } from "@/components/HomeScreen";
import { DashboardScreen } from "@/components/DashboardScreen";
import { BookingsScreen } from "@/components/BookingsScreen";
import { RevenuesScreen } from "@/components/RevenuesScreen";
import { ExpensesScreen } from "@/components/ExpensesScreen";
import { AnnualSummaryScreen } from "@/components/AnnualSummaryScreen";
import { SettingsScreen } from "@/components/SettingsScreen";

function getMonthRange(year: number, month: number) {
  const mStr = String(month).padStart(2, "0");
  const lastDay = new Date(year, month, 0).getDate();
  return {
    start: `${year}-${mStr}-01`,
    end: `${year}-${mStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

function MaChaiseApp() {
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [startDate, setStartDate] = useState("2026-12-01");
  const [endDate, setEndDate] = useState("2026-12-31");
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

      {activeTab === "dashboard" && (
        <DashboardScreen
          startDate={startDate}
          endDate={endDate}
          onChangeRange={(s, e) => {
            setStartDate(s);
            setEndDate(e);
          }}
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
            const range = getMonthRange(y, m);
            setStartDate(range.start);
            setEndDate(range.end);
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
