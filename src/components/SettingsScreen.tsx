"use client";

import React, { useState } from "react";
import { RotateCcw, CheckCircle2, AlertTriangle, Info } from "lucide-react";
import { computeYearOdometerStats } from "@/lib/mileage";
import { todayInToronto } from "@/lib/dates";
import { useAppStore } from "@/lib/store";

export function SettingsScreen() {
  const { activeAccount, updateSalon, updateOdometer, resetActiveAccount } =
    useAppStore();
  const { salon } = activeAccount;
  const [savedToast, setSavedToast] = useState(false);
  const [currentYear] = useState(() => Number(todayInToronto().slice(0, 4)));
  const [odoYear, setOdoYear] = useState(currentYear);
  // De 2025 (première année offerte) à l'année prochaine
  const odoYears = Array.from(
    { length: currentYear + 1 - 2025 + 1 },
    (_, i) => 2025 + i
  );
  const odo = activeAccount.odometers?.[odoYear];
  const odoStats = computeYearOdometerStats(
    activeAccount.mileageTrips ?? [],
    odo,
    odoYear
  );
  const usesMileage = (activeAccount.mileageTrips ?? []).length > 0;

  const notifySaved = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateSalon({ logoDataUrl: reader.result });
        notifySaved();
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">Réglages</h1>
          <p className="text-sm text-[#6B7280]">{activeAccount.label}</p>
        </div>
        {savedToast && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] bg-[#DCFCE7] px-3 py-1.5 rounded-full">
            <CheckCircle2 className="h-3.5 w-3.5" /> Enregistré
          </span>
        )}
      </div>

      {/* Infos du salon (pour Accueil et Factures PDF) */}
      <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3.5">
        <h2 className="font-bold text-base text-[#111827]">Infos du salon</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">
              Ton prénom
            </label>
            <input
              type="text"
              value={salon.firstName}
              onChange={(e) => {
                updateSalon({ firstName: e.target.value });
                notifySaved();
              }}
              placeholder="Ex. Éric"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">
              Nom du salon
            </label>
            <input
              type="text"
              value={salon.salonName}
              onChange={(e) => {
                updateSalon({ salonName: e.target.value });
                notifySaved();
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">
              Téléphone
            </label>
            <input
              type="text"
              value={salon.phone}
              onChange={(e) => {
                updateSalon({ phone: e.target.value });
                notifySaved();
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">
              Courriel (réponse aux factures)
            </label>
            <input
              type="email"
              value={salon.email}
              onChange={(e) => {
                updateSalon({ email: e.target.value });
                notifySaved();
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#374151] mb-1">
            Adresse
          </label>
          <input
            type="text"
            value={salon.address}
            onChange={(e) => {
              updateSalon({ address: e.target.value });
              notifySaved();
            }}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#374151] mb-1">
            Mot de remerciement sur les factures
          </label>
          <input
            type="text"
            value={salon.thankYouNote}
            onChange={(e) => {
              updateSalon({ thankYouNote: e.target.value });
              notifySaved();
            }}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="text-xs font-semibold text-[#111827]">
              Afficher « Réserver ton prochain rendez-vous » sur les factures
            </p>
            <p className="text-[11px] text-[#6B7280]">
              Utilise ton lien de l&apos;onglet Réservations (désactivé par
              défaut).
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(salon.showBookingOnInvoice)}
            onClick={() => {
              updateSalon({
                showBookingOnInvoice: !salon.showBookingOnInvoice,
              });
              notifySaved();
            }}
            className={`min-h-[44px] px-3.5 rounded-xl font-semibold text-xs shrink-0 cursor-pointer ${
              salon.showBookingOnInvoice
                ? "bg-[#94B432] text-white"
                : "bg-[#F3F4F6] text-[#4B5563]"
            }`}
          >
            {salon.showBookingOnInvoice ? "Activé" : "Désactivé"}
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#374151] mb-1.5">
            Logo facultatif (PNG/JPG pour les factures)
          </label>
          <label className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-[#F3F8E4] text-[#5C7418] text-sm font-semibold cursor-pointer">
            <span>{salon.logoDataUrl ? "Changer le logo" : "Choisir un logo"}</span>
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* Taxes TPS et TVQ */}
      <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-base text-[#111827]">
              Je suis inscrit(e) à la TPS et à la TVQ
            </h2>
            <p className="text-xs text-[#6B7280]">
              Désactivé par défaut. Changer ce réglage ne modifie pas les
              anciens revenus.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={salon.taxRegistered}
            onClick={() => {
              updateSalon({ taxRegistered: !salon.taxRegistered });
              notifySaved();
            }}
            className={`min-h-[44px] px-4 rounded-xl font-semibold text-xs shrink-0 cursor-pointer transition-colors ${
              salon.taxRegistered
                ? "bg-[#94B432] text-white"
                : "bg-[#F3F4F6] text-[#4B5563]"
            }`}
          >
            {salon.taxRegistered ? "Activé" : "Désactivé"}
          </button>
        </div>

        {salon.taxRegistered && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Numéro TPS
              </label>
              <input
                type="text"
                value={salon.tpsNumber}
                onChange={(e) => {
                  updateSalon({ tpsNumber: e.target.value });
                  notifySaved();
                }}
                placeholder="123456789 RT0001"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Numéro TVQ
              </label>
              <input
                type="text"
                value={salon.tvqNumber}
                onChange={(e) => {
                  updateSalon({ tvqNumber: e.target.value });
                  notifySaved();
                }}
                placeholder="1234567890 TQ0001"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
              />
            </div>
          </div>
        )}
      </section>

      {/* Pourcentage à mettre de côté + Réinitialisation */}
      <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[#374151] mb-1">
            Pourcentage du bénéfice à mettre de côté (%)
          </label>
          <input
            type="number"
            min={0}
            max={60}
            value={Math.round(salon.taxReserveRateBps / 100)}
            onChange={(e) => {
              const pct = Math.max(0, Math.min(60, Number(e.target.value)));
              updateSalon({ taxReserveRateBps: pct * 100 });
              notifySaved();
            }}
            className="w-32 min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm"
          />
        </div>

        <button
          onClick={resetActiveAccount}
          className="min-h-[44px] px-4 rounded-xl bg-[#FEE2E2] text-[#B91C1C] font-semibold text-xs flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Vider ce compte de test</span>
        </button>
      </section>

      {/* Odomètre du véhicule (facultatif) */}
      <section className="bg-white border border-[#EAECE8] rounded-2xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-base text-[#111827]">
              Odomètre du véhicule (facultatif)
            </h2>
            <p className="text-xs text-[#6B7280]">
              Permet de calculer le % professionnel dans le Sommaire annuel.
            </p>
          </div>
          <select
            aria-label="Année de l'odomètre"
            value={odoYear}
            onChange={(e) => setOdoYear(Number(e.target.value))}
            className="min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-sm bg-white font-semibold"
          >
            {odoYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">
              Odomètre début d&apos;année (km)
            </label>
            <input
              type="number"
              min={0}
              value={odo?.startKm ?? ""}
              onChange={(e) => {
                const v = e.target.value === "" ? undefined : Number(e.target.value);
                updateOdometer(odoYear, { startKm: v });
                notifySaved();
              }}
              placeholder="Ex. 45000"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-base md:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">
              Odomètre fin d&apos;année (km)
            </label>
            <input
              type="number"
              min={0}
              value={odo?.endKm ?? ""}
              onChange={(e) => {
                const v = e.target.value === "" ? undefined : Number(e.target.value);
                updateOdometer(odoYear, { endKm: v });
                notifySaved();
              }}
              placeholder="Ex. 55000"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-base md:text-sm"
            />
          </div>
        </div>

        {odoStats.error && (
          <div className="rounded-xl bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C] flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{odoStats.error}</span>
          </div>
        )}

        {usesMileage && (
          <div className="rounded-xl bg-[#F7F8F6] px-3.5 py-2.5 text-xs text-[#6B7280] flex items-start gap-2">
            <Info className="h-4 w-4 text-[#94B432] shrink-0 mt-0.5" />
            <span>
              Rappel : pense à noter le kilométrage de ton odomètre le 1er
              janvier de chaque année.
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
