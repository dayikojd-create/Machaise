"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  ExternalLink,
  Copy,
  Share2,
  QrCode,
  RefreshCw,
  CalendarCheck,
  AlertTriangle,
  CheckCircle2,
  X,
  Download,
  Unlink,
  HelpCircle,
} from "lucide-react";
import {
  BookingEvent,
  classifyBookings,
  hasPossibleDuplicateRevenue,
  IncomingCalendarEvent,
  suggestAmountForService,
  toTorontoDateStr,
  toTorontoTime24,
  validateHttpsBookingUrl,
} from "@/lib/bookings";
import { PaymentMethod } from "@/lib/finance";
import { formatCents } from "@/lib/format";
import { DEFAULT_PAYMENT_METHODS, useAppStore } from "@/lib/store";

function parseDollarsToCents(val: string): number {
  const normalized = val.replace(",", ".").replace(/[^0-9.]/g, "");
  const num = Number.parseFloat(normalized);
  if (Number.isNaN(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function BookingsScreen() {
  const {
    activeAccount,
    updateSalon,
    applySyncedEvents,
    disconnectCalendar,
    confirmBookingAsRevenue,
    markBookingResolution,
  } = useAppStore();

  const { salon, bookings, revenues, icalMaskedUrl, icalLastUpdatedAt } =
    activeAccount;

  // 1. Lien de réservation
  const [bookingInput, setBookingInput] = useState(salon.bookingUrl ?? "");
  const [bookingUrlError, setBookingUrlError] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // 2. Calendrier iCal
  const [icalInput, setIcalInput] = useState("");
  const [showGuide, setShowGuide] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewEvents, setPreviewEvents] = useState<
    IncomingCalendarEvent[] | null
  >(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  // 3. Conversion d'un rendez-vous en revenu
  const [confirmTarget, setConfirmTarget] = useState<BookingEvent | null>(null);
  const [revService, setRevService] = useState("");
  const [revDate, setRevDate] = useState("");
  const [revAmount, setRevAmount] = useState("");
  const [revTip, setRevTip] = useState("0");
  const [revPayment, setRevPayment] = useState<PaymentMethod>("Interac");
  const [suggestedUsed, setSuggestedUsed] = useState(false);
  const [submittingConfirm, setSubmittingConfirm] = useState(false);

  useEffect(() => {
    setBookingInput(salon.bookingUrl ?? "");
  }, [salon.bookingUrl]);

  // Synchronisation automatique toutes les 30 minutes si connecté
  useEffect(() => {
    if (!icalMaskedUrl) return;
    const timer = setInterval(() => {
      handleRefreshSync();
    }, 30 * 60 * 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [icalMaskedUrl, activeAccount.id]);

  const handleSaveBookingUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateHttpsBookingUrl(bookingInput);
    if (!res.ok) {
      setBookingUrlError(res.error);
      return;
    }
    setBookingUrlError(null);
    updateSalon({ bookingUrl: res.url });
  };

  const handleCopy = async () => {
    if (!salon.bookingUrl) return;
    try {
      await navigator.clipboard.writeText(salon.bookingUrl);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleShare = async () => {
    if (!salon.bookingUrl || typeof navigator === "undefined" || !navigator.share)
      return;
    try {
      await navigator.share({
        title: `Réserver chez ${salon.salonName}`,
        url: salon.bookingUrl,
      });
    } catch {
      // cancelled
    }
  };

  const handleShowQr = async () => {
    if (!salon.bookingUrl) return;
    const dataUrl = await QRCode.toDataURL(salon.bookingUrl, {
      width: 320,
      margin: 2,
      color: { dark: "#111827", light: "#FFFFFF" },
    });
    setQrDataUrl(dataUrl);
  };

  const handlePreviewIcal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncError(null);
    setPreviewLoading(true);
    try {
      const res = await fetch("/api/ical/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ icalUrl: icalInput.trim() }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        preview?: IncomingCalendarEvent[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setSyncError(json.error || "Impossible de lire ce calendrier.");
      } else {
        setPreviewEvents(json.preview ?? []);
      }
    } catch {
      setSyncError("Erreur réseau lors de la lecture du calendrier.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirmConnectIcal = async () => {
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch("/api/ical/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salonId: activeAccount.id,
          icalUrl: icalInput.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        events?: IncomingCalendarEvent[];
        maskedUrl?: string;
        lastUpdatedAt?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setSyncError(json.error || "La connexion au calendrier a échoué.");
      } else {
        applySyncedEvents(
          json.events ?? [],
          json.maskedUrl || "https://••••••.ics",
          json.lastUpdatedAt || new Date().toISOString(),
          true
        );
        setIcalInput("");
        setPreviewEvents(null);
      }
    } catch {
      setSyncError("Erreur réseau. Aucune donnée existante n'a été perdue.");
    } finally {
      setSyncing(false);
    }
  };

  const handleRefreshSync = async () => {
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch("/api/ical/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ salonId: activeAccount.id }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        events?: IncomingCalendarEvent[];
        maskedUrl?: string;
        lastUpdatedAt?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setSyncError(
          json.error ||
            "La mise à jour a échoué. Les rendez-vous affichés ne sont peut-être plus à jour."
        );
      } else {
        applySyncedEvents(
          json.events ?? [],
          json.maskedUrl || icalMaskedUrl || "https://••••••.ics",
          json.lastUpdatedAt || new Date().toISOString(),
          false
        );
      }
    } catch {
      setSyncError(
        "Impossible de joindre le calendrier. Les derniers rendez-vous connus sont conservés."
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    await fetch("/api/ical/sync", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ salonId: activeAccount.id }),
    });
    disconnectCalendar();
    setSyncError(null);
  };

  const openConfirmRevenue = (bkg: BookingEvent) => {
    const dStr = toTorontoDateStr(bkg.startsAt);
    const suggested = suggestAmountForService(revenues, bkg.title);
    setConfirmTarget(bkg);
    setRevService(bkg.title);
    setRevDate(dStr);
    setRevAmount(suggested !== null ? (suggested / 100).toFixed(2) : "");
    setSuggestedUsed(suggested !== null);
    setRevTip("0");
    setRevPayment("Interac");
    setSubmittingConfirm(false);
  };

  const handleSubmitConfirmRevenue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmTarget || submittingConfirm) return;
    const enteredAmountCents = parseDollarsToCents(revAmount);
    const tipCents = parseDollarsToCents(revTip);
    if (enteredAmountCents <= 0) return;

    setSubmittingConfirm(true);
    confirmBookingAsRevenue(confirmTarget.id, {
      date: revDate,
      service: revService.trim() || confirmTarget.title,
      enteredAmountCents,
      tipCents,
      paymentMethod: revPayment,
    });
    setConfirmTarget(null);
  };

  const { today, upcoming, toConfirm } = classifyBookings(bookings ?? []);
  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const duplicateWarning = confirmTarget
    ? hasPossibleDuplicateRevenue(revenues, revDate, revService)
    : false;

  const formattedLastSync = icalLastUpdatedAt
    ? new Intl.DateTimeFormat("fr-CA", {
        timeZone: "America/Toronto",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(icalLastUpdatedAt))
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#111827]">Réservations</h1>
        <p className="text-sm text-[#6B7280]">
          Partage ton lien et transforme tes rendez-vous en revenus
        </p>
      </div>

      {/* 1. Mon lien de réservation */}
      <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3.5">
        <h2 className="font-bold text-base text-[#111827]">
          1. Mon lien de réservation
        </h2>
        <form onSubmit={handleSaveBookingUrl} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="url"
            value={bookingInput}
            onChange={(e) => setBookingInput(e.target.value)}
            placeholder="https://calendly.com/mon-salon"
            className="w-full min-w-0 sm:flex-1 min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-base md:text-sm"
          />
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-semibold text-sm cursor-pointer shrink-0"
          >
            Enregistrer
          </button>
        </form>

        {bookingUrlError && (
          <p className="text-xs font-semibold text-[#B91C1C]">
            {bookingUrlError}
          </p>
        )}

        {salon.bookingUrl && (
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={salon.bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3.5 rounded-xl bg-[#F7F8F6] text-[#111827] text-xs font-semibold flex items-center gap-1.5"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Ouvrir</span>
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#F7F8F6] text-[#111827] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="h-4 w-4" />
              <span>{copiedToast ? "Copié !" : "Copier"}</span>
            </button>
            {canShare && (
              <button
                type="button"
                onClick={handleShare}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#F7F8F6] text-[#111827] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
                <span>Partager</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleShowQr}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#F3F8E4] text-[#5C7418] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span>Code QR</span>
            </button>
          </div>
        )}
      </section>

      {/* 2. Synchroniser mes rendez-vous (iCal secret) */}
      <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-bold text-base text-[#111827]">
              2. Synchroniser mes rendez-vous
            </h2>
            <p className="text-xs text-[#6B7280] mt-1">
              Ton lien de réservation est pour ta clientèle. Ton lien de
              calendrier est secret et sert à afficher tes rendez-vous ici.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="min-h-[44px] px-3 rounded-xl bg-[#F7F8F6] text-xs font-semibold text-[#4B5563] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <HelpCircle className="h-4 w-4 text-[#94B432]" />
            <span>Aide</span>
          </button>
        </div>

        {showGuide && (
          <div className="rounded-xl bg-[#F7F8F6] p-3.5 text-xs text-[#374151] space-y-1.5">
            <p className="font-bold text-[#111827]">
              Comment trouver ton lien dans Google Agenda :
            </p>
            <p>
              1. Ouvre Google Agenda sur un ordinateur → roue dentée{" "}
              <strong>Paramètres</strong>.
            </p>
            <p>
              2. Choisis ton calendrier de travail à gauche (conseil : utilise
              un calendrier réservé au travail).
            </p>
            <p>
              3. Descends à <strong>Intégrer l&apos;agenda</strong> et copie
              l&apos;<strong>Adresse secrète au format iCal</strong>.
            </p>
            <p className="text-[#6B7280] pt-1">
              Autre outil ? Cherche « iCal » ou « synchronisation de calendrier »
              dans ses réglages (tous les outils ne l&apos;offrent pas).
            </p>
          </div>
        )}

        {!icalMaskedUrl ? (
          <form onSubmit={handlePreviewIcal} className="space-y-3">
            <input
              type="url"
              required
              value={icalInput}
              onChange={(e) => setIcalInput(e.target.value)}
              placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
            />
            <button
              type="submit"
              disabled={previewLoading}
              className="min-h-[44px] px-4 rounded-xl bg-[#111827] text-white font-semibold text-xs sm:text-sm cursor-pointer"
            >
              {previewLoading
                ? "Lecture en cours…"
                : "Vérifier et voir l'aperçu"}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl bg-[#F7F8F6] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold text-[#111827]">{icalMaskedUrl}</p>
                {formattedLastSync && (
                  <p className="text-[#6B7280]">
                    Dernière mise à jour : {formattedLastSync} · Lecture seule
                    (l&apos;outil d&apos;origine peut avoir du retard)
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleRefreshSync}
                  className="min-h-[44px] px-3 rounded-xl bg-[#F3F8E4] text-[#5C7418] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                  />
                  <span>Actualiser</span>
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="min-h-[44px] px-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  <span>Déconnecter</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {syncError && (
          <div className="rounded-xl bg-[#FEE2E2] border border-[#FECACA] p-3 flex items-start gap-2 text-xs text-[#B91C1C]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{syncError}</p>
              <p className="mt-0.5">
                Vérifie ton lien secret iCal ou réessaie dans quelques minutes.
              </p>
            </div>
          </div>
        )}

        {/* Aperçu des 5 prochains événements avant activation */}
        {previewEvents && (
          <div className="rounded-2xl bg-[#F3F8E4] border border-[#DCE7B9] p-4 space-y-3">
            <p className="font-bold text-sm text-[#111827]">
              Aperçu des 5 prochains événements trouvés ({previewEvents.length})
            </p>
            {previewEvents.length === 0 ? (
              <p className="text-xs text-[#4B5563]">
                Aucun événement à venir trouvé, mais le calendrier est valide.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-[#111827]">
                {previewEvents.map((ev) => (
                  <li
                    key={ev.externalUid}
                    className="bg-white rounded-lg px-3 py-2 flex justify-between gap-2"
                  >
                    <span className="font-semibold">{ev.title}</span>
                    <span className="text-[#6B7280] tabular-nums">
                      {toTorontoDateStr(ev.startsAt)} ·{" "}
                      {toTorontoTime24(ev.startsAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPreviewEvents(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-white border border-[#EAECE8] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={syncing}
                onClick={handleConfirmConnectIcal}
                className="flex-1 min-h-[44px] rounded-xl bg-[#94B432] text-white text-xs font-semibold cursor-pointer"
              >
                {syncing ? "Activation…" : "Confirmer et activer"}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 3. Liste des rendez-vous : À confirmer, Aujourd'hui, À venir */}
      <div className="space-y-4">
        {/* À confirmer */}
        <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-[#111827]">
              À confirmer ({toConfirm.length})
            </h2>
            <span className="text-xs text-[#6B7280]">
              Rendez-vous terminés
            </span>
          </div>

          {toConfirm.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-2">
              Aucun rendez-vous en attente de confirmation.
            </p>
          ) : (
            <div className="space-y-3">
              {toConfirm.map((bkg) => (
                <div
                  key={bkg.id}
                  className="rounded-xl border border-[#EAECE8] bg-[#FAFAFA] p-3.5 space-y-2.5"
                >
                  <div>
                    <p className="font-bold text-sm text-[#111827]">
                      {bkg.title}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {toTorontoDateStr(bkg.startsAt)} ·{" "}
                      {toTorontoTime24(bkg.startsAt)} –{" "}
                      {toTorontoTime24(bkg.endsAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => openConfirmRevenue(bkg)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white text-xs font-semibold cursor-pointer"
                    >
                      Ajouter aux revenus
                    </button>
                    <button
                      onClick={() => markBookingResolution(bkg.id, "no_show")}
                      className="min-h-[44px] px-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold cursor-pointer"
                    >
                      Absence
                    </button>
                    <button
                      onClick={() => markBookingResolution(bkg.id, "ignored")}
                      className="min-h-[44px] px-3 rounded-xl bg-white border border-[#EAECE8] text-[#4B5563] text-xs font-semibold cursor-pointer"
                    >
                      Ignorer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Aujourd'hui */}
        <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-base text-[#111827]">
            Aujourd&apos;hui ({today.length})
          </h2>
          {today.length === 0 ? (
            <p className="text-sm text-[#6B7280]">
              Aucun rendez-vous prévu aujourd&apos;hui.
            </p>
          ) : (
            <div className="divide-y divide-[#EAECE8]">
              {today.map((bkg) => (
                <div key={bkg.id} className="py-2.5 flex justify-between gap-2">
                  <span className="font-semibold text-sm text-[#111827]">
                    {bkg.title}
                  </span>
                  <span className="text-xs text-[#6B7280] tabular-nums">
                    {toTorontoTime24(bkg.startsAt)} –{" "}
                    {toTorontoTime24(bkg.endsAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* À venir */}
        <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-base text-[#111827]">
            À venir ({upcoming.length})
          </h2>
          {upcoming.length === 0 ? (
            <p className="text-sm text-[#6B7280]">
              Aucun rendez-vous à venir.
            </p>
          ) : (
            <div className="divide-y divide-[#EAECE8]">
              {upcoming.map((bkg) => (
                <div key={bkg.id} className="py-2.5 flex justify-between gap-2">
                  <span className="font-semibold text-sm text-[#111827]">
                    {bkg.title}
                  </span>
                  <span className="text-xs text-[#6B7280] tabular-nums">
                    {toTorontoDateStr(bkg.startsAt)} ·{" "}
                    {toTorontoTime24(bkg.startsAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modale Code QR */}
      {qrDataUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setQrDataUrl(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white rounded-2xl border border-[#EAECE8] p-5 space-y-4 text-center shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#111827]">
                Code QR de réservation
              </h3>
              <button
                onClick={() => setQrDataUrl(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={qrDataUrl}
              alt="Code QR de réservation"
              className="mx-auto w-56 h-56 rounded-xl border border-[#EAECE8]"
            />
            <a
              href={qrDataUrl}
              download="QR-Reservation-MaChaise.png"
              className="w-full min-h-[44px] rounded-xl bg-[#94B432] text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Download className="h-4 w-4" />
              <span>Télécharger l&apos;image</span>
            </a>
          </div>
        </div>
      )}

      {/* Modale Confirmer un rendez-vous -> Revenu (plein écran sur téléphone, 1 champ/ligne) */}
      {confirmTarget && (
        <div
          className="fixed inset-0 z-50 bg-white md:bg-black/40 flex flex-col md:items-center md:justify-center md:p-4"
          onClick={() => setConfirmTarget(null)}
        >
          <form
            onSubmit={handleSubmitConfirmRevenue}
            onClick={(e) => e.stopPropagation()}
            className="w-full h-full md:h-auto md:max-w-md bg-white md:rounded-2xl md:border md:border-[#EAECE8] flex flex-col justify-between md:shadow-xl overflow-y-auto"
          >
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-[#111827]">
                  Ajouter aux revenus
                </h3>
                <button
                  type="button"
                  onClick={() => setConfirmTarget(null)}
                  aria-label="Fermer"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#6B7280] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {duplicateWarning && (
                <div className="rounded-xl bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#92400E] flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Attention : un revenu « {revService} » existe déjà le{" "}
                    {revDate}. Vérifie qu&apos;il ne s&apos;agit pas d&apos;un
                    doublon.
                  </span>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={revDate}
                  onChange={(e) => setRevDate(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Service
                </label>
                <input
                  type="text"
                  required
                  value={revService}
                  onChange={(e) => setRevService(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Montant ($)
                  {suggestedUsed && (
                    <span className="text-[#5C7418] font-normal">
                      {" "}
                      (suggéré)
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={revAmount}
                  onChange={(e) => setRevAmount(e.target.value)}
                  placeholder="160,00"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Pourboire ($)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={revTip}
                  onChange={(e) => setRevTip(e.target.value)}
                  placeholder="0,00"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  Moyen de paiement
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["Interac", "Comptant", "Carte"] as const).map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setRevPayment(pm)}
                      className={`min-h-[44px] px-2 rounded-xl text-sm font-semibold border cursor-pointer transition-colors ${
                        revPayment === pm
                          ? "bg-[#94B432] text-white border-[#94B432]"
                          : "bg-white text-[#374151] border-[#EAECE8]"
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-[#EAECE8] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <button
                type="submit"
                disabled={submittingConfirm}
                className="w-full min-h-[48px] rounded-xl bg-[#94B432] hover:bg-[#83A129] disabled:opacity-50 text-white font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Confirmer et ajouter aux revenus</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
