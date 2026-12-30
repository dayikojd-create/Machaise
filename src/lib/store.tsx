"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  BookingEvent,
  IncomingCalendarEvent,
  syncBookingsWithCalendar,
} from "./bookings";
import {
  computeTripTotalTenths,
  FrequentTrip,
  MileageTrip,
  VehicleOdometer,
} from "./mileage";
import {
  calculateTaxes,
  ExpenseEntry,
  getActiveInvoiceForRevenue,
  InvoiceRecord,
  nextInvoiceNumber,
  PaymentMethod,
  RevenueEntry,
} from "./finance";
import { SalonProfile } from "./invoice-pdf";

export const DEFAULT_SERVICES = [
  "Coupe",
  "Coloration",
  "Mise en plis",
  "Soin",
  "Tresses",
  "Pose d'extensions",
];

export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  "Interac",
  "Comptant",
  "Carte",
  "Autre",
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  "Produits",
  "Outils",
  "Loyer",
  "Publicité",
  "Formation",
  "Transport",
  "Essence et entretien du véhicule",
  "Assurances",
  "Téléphone et Internet",
  "Paie et commissions",
  "Autre",
];

export interface AccountData {
  id: string;
  label: string;
  salon: SalonProfile;
  revenues: RevenueEntry[];
  expenses: ExpenseEntry[];
  invoices: InvoiceRecord[];
  bookings: BookingEvent[];
  icalMaskedUrl: string | null;
  icalLastUpdatedAt: string | null;
  mileageTrips: MileageTrip[];
  frequentTrips: FrequentTrip[];
  odometers: Record<number, VehicleOdometer>;
}

function createEmptyAccount(
  id: string,
  label: string,
  taxRegistered = false
): AccountData {
  return {
    id,
    label,
    salon: {
      firstName: "",
      salonName: "Salon Ma Chaise",
      address: "1234 rue Saint-Denis, Montréal, QC",
      phone: "514-555-0199",
      email: "bonjour@salonmachaise.ca",
      thankYouNote: "Merci de ta confiance ! Au plaisir de te revoir bientôt.",
      taxRegistered,
      tpsNumber: taxRegistered ? "123456789 RT0001" : "",
      tvqNumber: taxRegistered ? "1234567890 TQ0001" : "",
      taxReserveRateBps: 2500,
      bookingUrl: "",
      showBookingOnInvoice: false,
    },
    revenues: [],
    expenses: [],
    invoices: [],
    bookings: [],
    icalMaskedUrl: null,
    icalLastUpdatedAt: null,
    mileageTrips: [],
    frequentTrips: [],
    odometers: {},
  };
}

const INITIAL_ACCOUNTS: AccountData[] = [
  createEmptyAccount("test-no-tax", "Compte test (sans taxes)", false),
  createEmptyAccount("test-with-tax", "Compte test (avec taxes)", true),
];

const STORAGE_KEY = "ma-chaise-accounts-v2";

interface StoreContextValue {
  accounts: AccountData[];
  activeAccount: AccountData;
  switchAccount: (id: string) => void;
  resetActiveAccount: () => void;
  updateSalon: (patch: Partial<SalonProfile>) => void;
  addRevenue: (input: {
    date: string;
    service: string;
    enteredAmountCents: number;
    tipCents: number;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => RevenueEntry;
  updateRevenue: (
    id: string,
    patch: {
      date: string;
      service: string;
      enteredAmountCents: number;
      tipCents: number;
      paymentMethod: PaymentMethod;
      notes?: string;
    }
  ) => { ok: boolean; error?: string };
  deleteRevenue: (id: string) => { ok: boolean; error?: string };
  createInvoice: (
    revenueId: string,
    clientName: string,
    clientEmail?: string
  ) => InvoiceRecord;
  markInvoiceSent: (invoiceId: string) => void;
  cancelInvoice: (invoiceId: string) => void;
  addExpense: (input: Omit<ExpenseEntry, "id">) => ExpenseEntry;
  updateExpense: (id: string, patch: Omit<ExpenseEntry, "id">) => void;
  deleteExpense: (id: string) => void;
  applySyncedEvents: (
    incoming: IncomingCalendarEvent[],
    maskedUrl: string,
    lastUpdatedAt: string,
    isFirstSync: boolean
  ) => void;
  disconnectCalendar: () => void;
  confirmBookingAsRevenue: (
    bookingId: string,
    input: {
      date: string;
      service: string;
      enteredAmountCents: number;
      tipCents: number;
      paymentMethod: PaymentMethod;
      notes?: string;
    }
  ) => { ok: boolean; revenue?: RevenueEntry };
  markBookingResolution: (
    bookingId: string,
    resolution: "no_show" | "ignored"
  ) => void;
  addMileageTrip: (
    input: Omit<MileageTrip, "id" | "salonId" | "totalTenthsKm">
  ) => MileageTrip;
  updateMileageTrip: (
    id: string,
    patch: Omit<MileageTrip, "id" | "salonId" | "totalTenthsKm">
  ) => void;
  deleteMileageTrip: (id: string) => void;
  addFrequentTrip: (
    input: Omit<FrequentTrip, "id" | "salonId">
  ) => FrequentTrip;
  deleteFrequentTrip: (id: string) => void;
  updateOdometer: (
    year: number,
    patch: { startKm?: number; endKm?: number }
  ) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<AccountData[]>(INITIAL_ACCOUNTS);
  const [activeId, setActiveId] = useState<string>("test-no-tax");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          accounts: AccountData[];
          activeId: string;
        };
        if (parsed.accounts?.length > 0) {
          setAccounts(parsed.accounts);
          setActiveId(parsed.activeId || parsed.accounts[0].id);
        }
      }
    } catch {
      // ignore storage read error
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ accounts, activeId })
      );
    } catch {
      // ignore storage write error
    }
  }, [accounts, activeId, hydrated]);

  const activeAccount =
    accounts.find((a) => a.id === activeId) ?? accounts[0];

  const updateActive = (updater: (acc: AccountData) => AccountData) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === activeAccount.id ? updater(a) : a))
    );
  };

  const switchAccount = (id: string) => setActiveId(id);

  const resetActiveAccount = () => {
    updateActive((acc) =>
      createEmptyAccount(acc.id, acc.label, acc.salon.taxRegistered)
    );
  };

  const updateSalon = (patch: Partial<SalonProfile>) => {
    updateActive((acc) => ({
      ...acc,
      salon: { ...acc.salon, ...patch },
    }));
  };

  const addRevenue: StoreContextValue["addRevenue"] = (input) => {
    const taxRegistered = activeAccount.salon.taxRegistered;
    const tax = calculateTaxes(input.enteredAmountCents, taxRegistered);
    const entry: RevenueEntry = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: input.date,
      service: input.service,
      enteredAmountCents: input.enteredAmountCents,
      preTaxCents: tax.preTaxCents,
      tpsCents: tax.tpsCents,
      tvqCents: tax.tvqCents,
      tipCents: input.tipCents,
      paymentMethod: input.paymentMethod,
      taxRegisteredAtCreation: taxRegistered,
      notes: input.notes,
    };
    updateActive((acc) => ({
      ...acc,
      revenues: [entry, ...acc.revenues],
    }));
    return entry;
  };

  const updateRevenue: StoreContextValue["updateRevenue"] = (id, patch) => {
    const activeInv = getActiveInvoiceForRevenue(activeAccount.invoices, id);
    if (activeInv) {
      return {
        ok: false,
        error: `Ce revenu est lié à la facture ${activeInv.invoiceNumber}. Annule d'abord cette facture avant de le modifier.`,
      };
    }
    const existing = activeAccount.revenues.find((r) => r.id === id);
    const taxReg = existing
      ? existing.taxRegisteredAtCreation
      : activeAccount.salon.taxRegistered;
    const tax = calculateTaxes(patch.enteredAmountCents, taxReg);

    updateActive((acc) => ({
      ...acc,
      revenues: acc.revenues.map((r) =>
        r.id === id
          ? {
              ...r,
              ...patch,
              preTaxCents: tax.preTaxCents,
              tpsCents: tax.tpsCents,
              tvqCents: tax.tvqCents,
            }
          : r
      ),
    }));
    return { ok: true };
  };

  const deleteRevenue: StoreContextValue["deleteRevenue"] = (id) => {
    const activeInv = getActiveInvoiceForRevenue(activeAccount.invoices, id);
    if (activeInv) {
      return {
        ok: false,
        error: `Ce revenu est lié à la facture ${activeInv.invoiceNumber}. Annule d'abord cette facture avant de le supprimer.`,
      };
    }
    updateActive((acc) => ({
      ...acc,
      revenues: acc.revenues.filter((r) => r.id !== id),
    }));
    return { ok: true };
  };

  const createInvoice: StoreContextValue["createInvoice"] = (
    revenueId,
    clientName,
    clientEmail
  ) => {
    const rev = activeAccount.revenues.find((r) => r.id === revenueId);
    const year = rev
      ? Number.parseInt(rev.date.slice(0, 4), 10)
      : new Date().getFullYear();
    const invoiceNumber = nextInvoiceNumber(activeAccount.invoices, year);
    const inv: InvoiceRecord = {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      revenueId,
      invoiceNumber,
      issuedAt: new Date().toISOString().slice(0, 10),
      clientName: clientName.trim(),
      clientEmail: clientEmail?.trim() || undefined,
      status: "created",
    };
    updateActive((acc) => ({
      ...acc,
      invoices: [inv, ...acc.invoices],
    }));
    return inv;
  };

  const markInvoiceSent = (invoiceId: string) => {
    updateActive((acc) => ({
      ...acc,
      invoices: acc.invoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, status: "sent" } : inv
      ),
    }));
  };

  const cancelInvoice = (invoiceId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    updateActive((acc) => ({
      ...acc,
      invoices: acc.invoices.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, status: "cancelled", cancelledAt: today }
          : inv
      ),
    }));
  };

  const addExpense: StoreContextValue["addExpense"] = (input) => {
    const entry: ExpenseEntry = {
      ...input,
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    updateActive((acc) => ({
      ...acc,
      expenses: [entry, ...acc.expenses],
    }));
    return entry;
  };

  const updateExpense: StoreContextValue["updateExpense"] = (id, patch) => {
    updateActive((acc) => ({
      ...acc,
      expenses: acc.expenses.map((e) => (e.id === id ? { ...patch, id } : e)),
    }));
  };

  const deleteExpense: StoreContextValue["deleteExpense"] = (id) => {
    updateActive((acc) => ({
      ...acc,
      expenses: acc.expenses.filter((e) => e.id !== id),
    }));
  };

  const applySyncedEvents: StoreContextValue["applySyncedEvents"] = (
    incoming,
    maskedUrl,
    lastUpdatedAt,
    isFirstSync
  ) => {
    updateActive((acc) => ({
      ...acc,
      icalMaskedUrl: maskedUrl,
      icalLastUpdatedAt: lastUpdatedAt,
      bookings: syncBookingsWithCalendar(
        acc.bookings ?? [],
        incoming,
        acc.id,
        isFirstSync
      ),
    }));
  };

  const disconnectCalendar = () => {
    updateActive((acc) => ({
      ...acc,
      icalMaskedUrl: null,
      icalLastUpdatedAt: null,
      bookings: (acc.bookings ?? []).filter((b) => Boolean(b.linkedRevenueId)),
    }));
  };

  const confirmBookingAsRevenue: StoreContextValue["confirmBookingAsRevenue"] = (
    bookingId,
    input
  ) => {
    const existingBkg = (activeAccount.bookings ?? []).find(
      (b) => b.id === bookingId
    );
    if (!existingBkg || existingBkg.linkedRevenueId) {
      return { ok: false };
    }
    const created = addRevenue(input);
    updateActive((acc) => ({
      ...acc,
      bookings: (acc.bookings ?? []).map((b) =>
        b.id === bookingId
          ? { ...b, resolution: "confirmed", linkedRevenueId: created.id }
          : b
      ),
    }));
    return { ok: true, revenue: created };
  };

  const markBookingResolution: StoreContextValue["markBookingResolution"] = (
    bookingId,
    resolution
  ) => {
    updateActive((acc) => ({
      ...acc,
      bookings: (acc.bookings ?? []).map((b) =>
        b.id === bookingId && !b.linkedRevenueId
          ? { ...b, resolution }
          : b
      ),
    }));
  };

  const addMileageTrip: StoreContextValue["addMileageTrip"] = (input) => {
    const trip: MileageTrip = {
      ...input,
      id: `km-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      salonId: activeAccount.id,
      totalTenthsKm: computeTripTotalTenths(
        input.oneWayTenthsKm,
        input.roundTrip
      ),
    };
    updateActive((acc) => ({
      ...acc,
      mileageTrips: [trip, ...(acc.mileageTrips ?? [])],
    }));
    return trip;
  };

  const updateMileageTrip: StoreContextValue["updateMileageTrip"] = (
    id,
    patch
  ) => {
    const totalTenthsKm = computeTripTotalTenths(
      patch.oneWayTenthsKm,
      patch.roundTrip
    );
    updateActive((acc) => ({
      ...acc,
      mileageTrips: (acc.mileageTrips ?? []).map((t) =>
        t.id === id ? { ...t, ...patch, totalTenthsKm } : t
      ),
    }));
  };

  const deleteMileageTrip = (id: string) => {
    updateActive((acc) => ({
      ...acc,
      mileageTrips: (acc.mileageTrips ?? []).filter((t) => t.id !== id),
    }));
  };

  const addFrequentTrip: StoreContextValue["addFrequentTrip"] = (input) => {
    const ft: FrequentTrip = {
      ...input,
      id: `ft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      salonId: activeAccount.id,
    };
    updateActive((acc) => ({
      ...acc,
      frequentTrips: [ft, ...(acc.frequentTrips ?? [])],
    }));
    return ft;
  };

  const deleteFrequentTrip = (id: string) => {
    updateActive((acc) => ({
      ...acc,
      frequentTrips: (acc.frequentTrips ?? []).filter((f) => f.id !== id),
    }));
  };

  const updateOdometer: StoreContextValue["updateOdometer"] = (year, patch) => {
    updateActive((acc) => ({
      ...acc,
      odometers: {
        ...(acc.odometers ?? {}),
        [year]: {
          ...(acc.odometers?.[year] ?? { year }),
          ...patch,
          year,
        },
      },
    }));
  };

  return (
    <StoreContext.Provider
      value={{
        accounts,
        activeAccount,
        switchAccount,
        resetActiveAccount,
        updateSalon,
        addRevenue,
        updateRevenue,
        deleteRevenue,
        createInvoice,
        markInvoiceSent,
        cancelInvoice,
        addExpense,
        updateExpense,
        deleteExpense,
        applySyncedEvents,
        disconnectCalendar,
        confirmBookingAsRevenue,
        markBookingResolution,
        addMileageTrip,
        updateMileageTrip,
        deleteMileageTrip,
        addFrequentTrip,
        deleteFrequentTrip,
        updateOdometer,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useAppStore must be used inside AppStoreProvider");
  return ctx;
}
