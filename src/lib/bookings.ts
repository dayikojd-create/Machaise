import { RevenueEntry } from "./finance";

export type BookingCalendarStatus = "confirmed" | "cancelled";
export type BookingResolution = "pending" | "confirmed" | "no_show" | "ignored";

/**
 * Données minimales conservées pour un rendez-vous synchronisé.
 * Aucune description, aucun invité, aucune coordonnée.
 */
export interface BookingEvent {
  id: string;
  salonId: string;
  externalUid: string;
  title: string;
  startsAt: string; // ISO 8601
  endsAt: string; // ISO 8601
  calendarStatus: BookingCalendarStatus;
  resolution: BookingResolution;
  linkedRevenueId?: string;
}

export interface IncomingCalendarEvent {
  externalUid: string;
  title: string;
  startsAt: string;
  endsAt: string;
  calendarStatus: BookingCalendarStatus;
}

export function validateHttpsBookingUrl(
  raw: string
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Entre une adresse." };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return {
        ok: false,
        error: "L'adresse doit commencer par https:// pour être sécurisée.",
      };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: "Cette adresse ne semble pas valide." };
  }
}

export function toTorontoDateStr(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function toTorontoTime24(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("fr-CA", {
    timeZone: "America/Toronto",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(d)
    .replace(" h ", ":");
}

/**
 * Synchronise les événements iCal dans la liste du salon :
 * - Lors de la 1re connexion, ne propose que les rendez-vous à partir d'aujourd'hui.
 * - Met à jour heure/titre/annulation sans créer de doublon.
 * - Ne modifie jamais un rendez-vous déjà lié à un revenu.
 * - Purge après 90 jours les rendez-vous passés non liés à un revenu.
 */
export function syncBookingsWithCalendar(
  existing: BookingEvent[],
  incoming: IncomingCalendarEvent[],
  salonId: string,
  isFirstSync: boolean,
  now: Date = new Date()
): BookingEvent[] {
  const todayToronto = toTorontoDateStr(now.toISOString());
  const cutoff90dMs = now.getTime() - 90 * 24 * 60 * 60 * 1000;

  const byUid = new Map<string, BookingEvent>();
  for (const ev of existing) {
    byUid.set(ev.externalUid, ev);
  }

  for (const inc of incoming) {
    if (isFirstSync && toTorontoDateStr(inc.startsAt) < todayToronto) {
      continue;
    }

    const prev = byUid.get(inc.externalUid);
    if (prev) {
      // Si déjà lié à un revenu, ne modifie pas le lien ni le revenu
      if (prev.linkedRevenueId) {
        continue;
      }
      byUid.set(inc.externalUid, {
        ...prev,
        title: inc.title,
        startsAt: inc.startsAt,
        endsAt: inc.endsAt,
        calendarStatus: inc.calendarStatus,
      });
    } else {
      byUid.set(inc.externalUid, {
        id: `bkg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        salonId,
        externalUid: inc.externalUid,
        title: inc.title,
        startsAt: inc.startsAt,
        endsAt: inc.endsAt,
        calendarStatus: inc.calendarStatus,
        resolution: "pending",
      });
    }
  }

  // Purge > 90 jours si non lié à un revenu
  return Array.from(byUid.values())
    .filter((ev) => {
      if (ev.linkedRevenueId) return true;
      const endMs = new Date(ev.endsAt).getTime();
      return endMs >= cutoff90dMs;
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function classifyBookings(
  events: BookingEvent[],
  now: Date = new Date()
): {
  today: BookingEvent[];
  upcoming: BookingEvent[];
  toConfirm: BookingEvent[];
} {
  const nowMs = now.getTime();
  const todayStr = toTorontoDateStr(now.toISOString());

  const today: BookingEvent[] = [];
  const upcoming: BookingEvent[] = [];
  const toConfirm: BookingEvent[] = [];

  for (const ev of events) {
    if (ev.calendarStatus === "cancelled") continue;
    if (ev.resolution !== "pending") continue;

    const endMs = new Date(ev.endsAt).getTime();
    if (endMs <= nowMs) {
      toConfirm.push(ev);
      continue;
    }

    const evDate = toTorontoDateStr(ev.startsAt);
    if (evDate === todayStr) {
      today.push(ev);
    } else if (evDate > todayStr) {
      upcoming.push(ev);
    }
  }

  return { today, upcoming, toConfirm };
}

export function suggestAmountForService(
  revenues: RevenueEntry[],
  title: string
): number | null {
  const normalized = title.trim().toLowerCase();
  const match = [...revenues]
    .sort((a, b) => b.date.localeCompare(a.date))
    .find((r) => r.service.trim().toLowerCase() === normalized);
  return match ? match.enteredAmountCents : null;
}

export function hasPossibleDuplicateRevenue(
  revenues: RevenueEntry[],
  dateStr: string,
  service: string
): boolean {
  const normalized = service.trim().toLowerCase();
  return revenues.some(
    (r) => r.date === dateStr && r.service.trim().toLowerCase() === normalized
  );
}

export function getEveningReminderMessage(
  hasEntriesToday: boolean,
  toConfirmCount: number
): string | null {
  if (toConfirmCount > 0) {
    return "Tu as des rendez-vous à confirmer.";
  }
  if (!hasEntriesToday) {
    return "Tu n'as rien inscrit aujourd'hui.";
  }
  return null;
}
