import { NextRequest, NextResponse } from "next/server";
import { fetchIcsSafely, parseIcsToMinimalEvents } from "@/lib/ical-security";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { icalUrl?: string };
    if (!body.icalUrl) {
      return NextResponse.json(
        { error: "Colle d'abord ton lien de calendrier (.ics)." },
        { status: 400 }
      );
    }

    const icsText = await fetchIcsSafely(body.icalUrl);
    const now = new Date();
    const events = parseIcsToMinimalEvents(icsText, now);
    const upcomingFive = events
      .filter(
        (e) =>
          e.calendarStatus !== "cancelled" &&
          new Date(e.endsAt).getTime() >= now.getTime()
      )
      .slice(0, 5);

    return NextResponse.json({
      ok: true,
      preview: upcomingFive,
      totalFound: events.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Impossible de lire ce calendrier. Vérifie que le lien est correct.",
      },
      { status: 400 }
    );
  }
}
