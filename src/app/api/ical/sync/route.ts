import { NextRequest, NextResponse } from "next/server";
import {
  decryptSecret,
  fetchIcsSafely,
  getEncryptedIcalForSalon,
  parseIcsToMinimalEvents,
  removeEncryptedIcalForSalon,
  saveEncryptedIcalForSalon,
} from "@/lib/ical-security";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      salonId?: string;
      icalUrl?: string;
    };
    const salonId = body.salonId;
    if (!salonId) {
      return NextResponse.json({ error: "Salon requis." }, { status: 400 });
    }

    let rawUrl: string;
    let maskedUrl: string;

    if (body.icalUrl) {
      const saved = saveEncryptedIcalForSalon(salonId, body.icalUrl);
      rawUrl = body.icalUrl;
      maskedUrl = saved.maskedUrl;
    } else {
      const existing = getEncryptedIcalForSalon(salonId);
      if (!existing) {
        return NextResponse.json(
          { error: "Aucun calendrier connecté." },
          { status: 404 }
        );
      }
      rawUrl = decryptSecret(existing.encryptedUrl);
      maskedUrl = existing.maskedUrl;
    }

    const icsText = await fetchIcsSafely(rawUrl);
    const events = parseIcsToMinimalEvents(icsText, new Date());
    const lastUpdatedAt = new Date().toISOString();

    return NextResponse.json({
      ok: true,
      events,
      maskedUrl,
      lastUpdatedAt,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "La synchronisation a échoué. Tes derniers rendez-vous connus sont conservés.",
      },
      { status: 502 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = (await req.json()) as { salonId?: string };
    if (body.salonId) {
      removeEncryptedIcalForSalon(body.salonId);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
