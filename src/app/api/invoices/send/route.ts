import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { todayInToronto } from "@/lib/dates";

// Limite en mémoire par salon et par jour (50 envois/jour/salon)
const dailySendCounter = new Map<string, number>();

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Resend n'est pas encore configuré sur le serveur (variable RESEND_API_KEY manquante). Tu peux télécharger ou partager le PDF en attendant.",
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const {
      salonId = "default",
      salonName,
      salonEmail,
      recipientEmail,
      clientName,
      invoiceNumber,
      totalFormatted,
      pdfBase64,
    } = body as {
      salonId?: string;
      salonName: string;
      salonEmail: string;
      recipientEmail: string;
      clientName: string;
      invoiceNumber: string;
      totalFormatted: string;
      pdfBase64: string;
    };

    if (!recipientEmail || !invoiceNumber || !pdfBase64) {
      return NextResponse.json(
        { error: "Courriel destinataire, numéro ou PDF manquant." },
        { status: 400 }
      );
    }

    const todayKey = `${salonId}:${todayInToronto()}`;
    const currentCount = dailySendCounter.get(todayKey) ?? 0;
    if (currentCount >= 50) {
      return NextResponse.json(
        {
          error:
            "Limite quotidienne de 50 envois atteinte pour ce salon. Réessaie demain ou télécharge le PDF.",
        },
        { status: 429 }
      );
    }

    const fromDomain =
      process.env.RESEND_FROM_EMAIL || "factures@machaise.app";
    const resend = new Resend(apiKey);

    const { data, error } = await resend.emails.send({
      from: `${salonName || "Ma Chaise"} <${fromDomain}>`,
      to: [recipientEmail],
      replyTo: salonEmail || undefined,
      subject: `Facture ${invoiceNumber} — ${salonName || "Ma Chaise"}`,
      text: `Bonjour ${clientName},\n\nVoici ta facture ${invoiceNumber} d'un montant total de ${totalFormatted}.\n\nMerci !\n${salonName || "Ma Chaise"}`,
      attachments: [
        {
          filename: `Facture-${invoiceNumber}.pdf`,
          content: pdfBase64,
        },
      ],
    });

    if (error) {
      return NextResponse.json(
        {
          error: `Resend a refusé l'envoi : ${error.message}. Vérifie ton domaine ou réessaie.`,
        },
        { status: 502 }
      );
    }

    dailySendCounter.set(todayKey, currentCount + 1);
    return NextResponse.json({ ok: true, id: data?.id });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Erreur serveur : ${err.message}`
            : "Erreur inconnue lors de l'envoi.",
      },
      { status: 500 }
    );
  }
}
