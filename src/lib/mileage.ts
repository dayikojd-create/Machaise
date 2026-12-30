export type MileageReason =
  | "Chez une cliente ou un client"
  | "Achat de produits"
  | "Formation"
  | "Autre";

export const MILEAGE_REASONS: MileageReason[] = [
  "Chez une cliente ou un client",
  "Achat de produits",
  "Formation",
  "Autre",
];

export interface MileageTrip {
  id: string;
  salonId: string;
  date: string; // YYYY-MM-DD
  departure: string;
  destination: string;
  reason: MileageReason;
  customReason?: string;
  /** Distance aller en dixièmes de km (ex: 12.5 km = 125) */
  oneWayTenthsKm: number;
  roundTrip: boolean;
  /** Distance totale en dixièmes de km */
  totalTenthsKm: number;
}

export interface FrequentTrip {
  id: string;
  salonId: string;
  label: string;
  departure: string;
  destination: string;
  reason: MileageReason;
  customReason?: string;
  oneWayTenthsKm: number;
  roundTrip: boolean;
}

export interface VehicleOdometer {
  year: number;
  startKm?: number;
  endKm?: number;
}

export function computeTripTotalTenths(
  oneWayTenthsKm: number,
  roundTrip: boolean
): number {
  return roundTrip ? oneWayTenthsKm * 2 : oneWayTenthsKm;
}

export function parseKmToTenths(raw: string): number {
  const normalized = raw.replace(",", ".").replace(/[^0-9.]/g, "");
  const num = Number.parseFloat(normalized);
  if (Number.isNaN(num) || num <= 0) return 0;
  return Math.round(num * 10);
}

export function formatKm(tenthsKm: number): string {
  const whole = Math.floor(tenthsKm / 10);
  const dec = Math.abs(tenthsKm % 10);
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  return dec === 0 ? `${wholeStr}\u00A0km` : `${wholeStr},${dec}\u00A0km`;
}

export function formatPercentOneDecimal(pct: number): string {
  const rounded = Math.round(pct * 10) / 10;
  return `${rounded.toFixed(1).replace(".", ",")}\u00A0%`;
}

export function computeMonthMileageTenths(
  trips: MileageTrip[],
  year: number,
  month: number
): number {
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  return trips
    .filter((t) => t.date.startsWith(prefix))
    .reduce((sum, t) => sum + t.totalTenthsKm, 0);
}

export function computeYearOdometerStats(
  trips: MileageTrip[],
  odometer: VehicleOdometer | undefined,
  year: number
): {
  hasBoth: boolean;
  totalKm: number;
  proTenthsKm: number;
  proPercent: number;
  error: string | null;
} {
  const proTenthsKm = trips
    .filter((t) => t.date.startsWith(`${year}-`))
    .reduce((sum, t) => sum + t.totalTenthsKm, 0);

  if (
    !odometer ||
    odometer.startKm === undefined ||
    odometer.endKm === undefined
  ) {
    return {
      hasBoth: false,
      totalKm: 0,
      proTenthsKm,
      proPercent: 0,
      error: null,
    };
  }

  if (odometer.endKm < odometer.startKm) {
    return {
      hasBoth: true,
      totalKm: 0,
      proTenthsKm,
      proPercent: 0,
      error:
        "Le kilométrage de fin d'année ne peut pas être plus petit que celui du début.",
    };
  }

  const totalKm = odometer.endKm - odometer.startKm;
  const proKm = proTenthsKm / 10;

  if (proKm > totalKm) {
    return {
      hasBoth: true,
      totalKm,
      proTenthsKm,
      proPercent: 0,
      error:
        "Les km professionnels dépassent les km totaux du véhicule. Vérifie ton odomètre.",
    };
  }

  const proPercent = totalKm > 0 ? Math.round((proKm / totalKm) * 1000) / 10 : 0;
  return {
    hasBoth: true,
    totalKm,
    proTenthsKm,
    proPercent,
    error: null,
  };
}
