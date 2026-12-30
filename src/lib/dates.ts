import { toTorontoDateStr } from "./bookings";

/**
 * Date du jour au Québec (YYYY-MM-DD).
 * Ne pas utiliser `toISOString()` pour ça : il donne la date UTC,
 * donc celle du lendemain dès 19 h (hiver) ou 20 h (été) au Québec.
 */
export function todayInToronto(now: Date = new Date()): string {
  return toTorontoDateStr(now.toISOString());
}

/** Premier et dernier jour d'un mois (month : 1..12), en YYYY-MM-DD. */
export function getMonthRange(
  year: number,
  month: number
): { start: string; end: string } {
  const mStr = String(month).padStart(2, "0");
  const lastDay = new Date(year, month, 0).getDate();
  return {
    start: `${year}-${mStr}-01`,
    end: `${year}-${mStr}-${String(lastDay).padStart(2, "0")}`,
  };
}
