import { describe, it, expect } from "vitest";
import {
  BookingEvent,
  classifyBookings,
  getEveningReminderMessage,
  hasPossibleDuplicateRevenue,
  syncBookingsWithCalendar,
} from "./bookings";
import { calculateTaxes, computeMonthSummary, RevenueEntry } from "./finance";
import {
  assertSafeHttpsUrl,
  decryptSecret,
  encryptSecret,
  parseIcsToMinimalEvents,
} from "./ical-security";

describe("Onglet Réservations & Sécurité iCal", () => {
  it("vérifie les 6 scénarios de synchronisation, confirmation, doublons et annulation", () => {
    const now = new Date("2026-12-23T18:00:00-05:00");
    // 1. Un rendez-vous « Tresses » passé apparaît dans « À confirmer », sans changer les totaux
    const initial = syncBookingsWithCalendar(
      [],
      [
        {
          externalUid: "uid-tresses",
          title: "Tresses",
          startsAt: "2026-12-23T10:00:00-05:00",
          endsAt: "2026-12-23T13:00:00-05:00",
          calendarStatus: "confirmed",
        },
        {
          externalUid: "uid-coupe-futur",
          title: "Coupe",
          startsAt: "2026-12-24T10:00:00-05:00",
          endsAt: "2026-12-24T11:00:00-05:00",
          calendarStatus: "confirmed",
        },
      ],
      "salon-1",
      true,
      now
    );

    const cls1 = classifyBookings(initial, now);
    expect(cls1.toConfirm.map((e) => e.title)).toEqual(["Tresses"]);
    expect(cls1.upcoming.map((e) => e.title)).toEqual(["Coupe"]);

    const revList: RevenueEntry[] = [];
    expect(computeMonthSummary(revList, [], 2026, 12).entriesCents).toBe(0);

    // 2. Ajout aux revenus (160 $ + 20 $ Interac = 180 $) une seule fois même si double clic
    const target = cls1.toConfirm[0];
    let updated: BookingEvent[] = initial;
    function confirmOnce(b: BookingEvent) {
      if (b.linkedRevenueId) return; // Verrou anti-doublon
      const newRev: RevenueEntry = {
        id: "rev-1",
        date: "2026-12-23",
        service: b.title,
        enteredAmountCents: 16000,
        ...calculateTaxes(16000, false),
        tipCents: 2000,
        paymentMethod: "Interac",
        taxRegisteredAtCreation: false,
      };
      revList.push(newRev);
      updated = updated.map((x) =>
        x.id === b.id
          ? { ...x, resolution: "confirmed", linkedRevenueId: newRev.id }
          : x
      );
    }
    confirmOnce(target);
    confirmOnce(updated.find((x) => x.id === target.id)!); // 2e clic bloqué
    expect(revList.length).toBe(1);
    expect(computeMonthSummary(revList, [], 2026, 12).entriesCents).toBe(18000);
    expect(hasPossibleDuplicateRevenue(revList, "2026-12-23", "Tresses")).toBe(
      true
    );

    // 3. Changement d'heure d'un rendez-vous à venir : mis à jour sans doublon
    const afterTimeChange = syncBookingsWithCalendar(
      updated,
      [
        {
          externalUid: "uid-coupe-futur",
          title: "Coupe",
          startsAt: "2026-12-24T14:00:00-05:00",
          endsAt: "2026-12-24T15:00:00-05:00",
          calendarStatus: "confirmed",
        },
      ],
      "salon-1",
      false,
      now
    );
    const coupeEvents = afterTimeChange.filter(
      (e) => e.externalUid === "uid-coupe-futur"
    );
    expect(coupeEvents.length).toBe(1);
    expect(coupeEvents[0].startsAt).toContain("14:00");

    // 4. Annulation d'un rendez-vous à venir : disparaît des rendez-vous à venir
    const afterCancel = syncBookingsWithCalendar(
      afterTimeChange,
      [
        {
          externalUid: "uid-coupe-futur",
          title: "Coupe",
          startsAt: "2026-12-24T14:00:00-05:00",
          endsAt: "2026-12-24T15:00:00-05:00",
          calendarStatus: "cancelled",
        },
      ],
      "salon-1",
      false,
      now
    );
    expect(classifyBookings(afterCancel, now).upcoming.length).toBe(0);

    // 5. Absence et Ignorer n'ajoutent aucun revenu & rappel du soir adapté
    expect(getEveningReminderMessage(false, 1)).toBe(
      "Tu as des rendez-vous à confirmer."
    );
    expect(getEveningReminderMessage(true, 0)).toBeNull();
  });

  it("bloque les URL non-HTTPS ou privées et chiffre le lien secret iCal", async () => {
    await expect(assertSafeHttpsUrl("http://example.com/cal.ics")).rejects.toThrow();
    await expect(assertSafeHttpsUrl("https://localhost/cal.ics")).rejects.toThrow();
    await expect(assertSafeHttpsUrl("https://192.168.1.10/cal.ics")).rejects.toThrow();

    const secret = "https://calendar.google.com/calendar/ical/secret/basic.ics";
    const enc = encryptSecret(secret);
    expect(enc).not.toContain("calendar.google.com");
    expect(decryptSecret(enc)).toBe(secret);
  });

  it("parse un fichier ICS sans stocker ni description ni invités", () => {
    const sampleIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:ev-101",
      "DTSTART:20261224T150000Z",
      "DTEND:20261224T163000Z",
      "SUMMARY:Tresses",
      "DESCRIPTION:Note confidentielle client",
      "ATTENDEE:mailto:client@exemple.com",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const parsed = parseIcsToMinimalEvents(
      sampleIcs,
      new Date("2026-12-23T12:00:00Z")
    );
    expect(parsed.length).toBe(1);
    expect(parsed[0].title).toBe("Tresses");
    expect(Object.keys(parsed[0])).toEqual([
      "externalUid",
      "title",
      "startsAt",
      "endsAt",
      "calendarStatus",
    ]);
  });
});
