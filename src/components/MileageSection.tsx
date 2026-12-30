"use client";

import React, { useState } from "react";
import {
  Plus,
  Car,
  Pencil,
  Trash2,
  X,
  Info,
  Bookmark,
} from "lucide-react";
import {
  computeMonthMileageTenths,
  computeTripTotalTenths,
  formatKm,
  FrequentTrip,
  MILEAGE_REASONS,
  MileageReason,
  MileageTrip,
  parseKmToTenths,
} from "@/lib/mileage";
import { todayInToronto } from "@/lib/dates";
import { useAppStore } from "@/lib/store";

export function MileageSection() {
  const {
    activeAccount,
    addMileageTrip,
    updateMileageTrip,
    deleteMileageTrip,
    addFrequentTrip,
    deleteFrequentTrip,
  } = useAppStore();

  const trips = activeAccount.mileageTrips ?? [];
  const frequentTrips = activeAccount.frequentTrips ?? [];

  const [selectedMonth, setSelectedMonth] = useState(() =>
    todayInToronto().slice(0, 7)
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [date, setDate] = useState(() => todayInToronto());
  const [departure, setDeparture] = useState("");
  const [destination, setDestination] = useState("");
  const [reason, setReason] = useState<MileageReason>(MILEAGE_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [distanceStr, setDistanceStr] = useState("");
  const [roundTrip, setRoundTrip] = useState(false);
  const [saveAsFrequent, setSaveAsFrequent] = useState(false);

  const [yearNum, monthNum] = selectedMonth.split("-").map(Number);
  const monthTotalTenths = computeMonthMileageTenths(
    trips,
    yearNum || 2026,
    monthNum || 12
  );

  const filteredTrips = [...trips]
    .filter((t) => t.date.startsWith(selectedMonth))
    .sort((a, b) => b.date.localeCompare(a.date));

  const oneWayTenthsPreview = parseKmToTenths(distanceStr);
  const totalPreviewTenths = computeTripTotalTenths(
    oneWayTenthsPreview,
    roundTrip
  );

  const openNewForm = () => {
    setEditingId(null);
    setDate(todayInToronto());
    setDeparture("");
    setDestination("");
    setReason(MILEAGE_REASONS[0]);
    setCustomReason("");
    setDistanceStr("");
    setRoundTrip(false);
    setSaveAsFrequent(false);
    setFormOpen(true);
  };

  const openEditForm = (t: MileageTrip) => {
    setEditingId(t.id);
    setDate(t.date);
    setDeparture(t.departure);
    setDestination(t.destination);
    setReason(t.reason);
    setCustomReason(t.customReason || "");
    setDistanceStr((t.oneWayTenthsKm / 10).toString().replace(".", ","));
    setRoundTrip(t.roundTrip);
    setSaveAsFrequent(false);
    setFormOpen(true);
  };

  const handleQuickAddFrequent = (ft: FrequentTrip) => {
    addMileageTrip({
      date: todayInToronto(),
      departure: ft.departure,
      destination: ft.destination,
      reason: ft.reason,
      customReason: ft.customReason,
      oneWayTenthsKm: ft.oneWayTenthsKm,
      roundTrip: ft.roundTrip,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tenths = parseKmToTenths(distanceStr);
    if (!departure.trim() || !destination.trim() || tenths <= 0) return;
    if (reason === "Autre" && !customReason.trim()) return;

    const payload = {
      date,
      departure: departure.trim(),
      destination: destination.trim(),
      reason,
      customReason: reason === "Autre" ? customReason.trim() : undefined,
      oneWayTenthsKm: tenths,
      roundTrip,
    };

    if (editingId) {
      updateMileageTrip(editingId, payload);
    } else {
      addMileageTrip(payload);
      if (saveAsFrequent) {
        addFrequentTrip({
          label: `${payload.departure} → ${payload.destination}`,
          ...payload,
        });
      }
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Total du mois + bouton Ajouter un trajet */}
      <div className="bg-white border border-[#EAECE8] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#6B7280]">
            Total du mois ({selectedMonth})
          </p>
          <p className="text-3xl font-bold text-[#111827] tabular-nums mt-0.5">
            {formatKm(monthTotalTenths)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Mois du kilométrage"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-[#EAECE8] text-base md:text-sm font-semibold bg-white"
          />
          <button
            onClick={openNewForm}
            className="min-h-[44px] px-4 rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Ajouter un trajet</span>
          </button>
        </div>
      </div>

      {/* Trajets fréquents (2 touches) */}
      {frequentTrips.length > 0 && (
        <section className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-2.5">
          <p className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
            <Bookmark className="h-3.5 w-3.5 text-[#94B432]" />
            <span>Trajets fréquents (touche pour ajouter aujourd&apos;hui)</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {frequentTrips.map((ft) => (
              <div
                key={ft.id}
                className="inline-flex items-center rounded-xl bg-[#F3F8E4] border border-[#DCE7B9] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => handleQuickAddFrequent(ft)}
                  className="min-h-[44px] px-3 text-xs font-semibold text-[#5C7418] cursor-pointer"
                >
                  + {ft.label} (
                  {formatKm(
                    computeTripTotalTenths(ft.oneWayTenthsKm, ft.roundTrip)
                  )}
                  )
                </button>
                <button
                  type="button"
                  aria-label="Retirer ce trajet fréquent"
                  onClick={() => deleteFrequentTrip(ft.id)}
                  className="min-h-[44px] px-2 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Note maison -> travail */}
      <div className="bg-white border border-[#EAECE8] rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-[#6B7280]">
        <Info className="h-4 w-4 text-[#94B432] shrink-0 mt-0.5" />
        <span>
          Le trajet entre la maison et ton lieu de travail habituel est
          généralement personnel. En cas de doute, demande à ton comptable.
        </span>
      </div>

      {/* Liste des trajets */}
      {filteredTrips.length === 0 ? (
        <div className="bg-white border border-[#EAECE8] rounded-2xl p-8 text-center space-y-2">
          <Car className="h-8 w-8 mx-auto text-[#94B432]" />
          <p className="font-semibold text-[#111827]">
            Aucun trajet enregistré pour {selectedMonth}
          </p>
          <p className="text-sm text-[#6B7280]">
            Appuie sur « Ajouter un trajet » pour noter un déplacement
            professionnel.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Tableau ordinateur (1024px+) */}
          <div className="hidden lg:block bg-white border border-[#EAECE8] rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F8F6] text-xs font-semibold text-[#6B7280] border-b border-[#EAECE8]">
                <tr>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Trajet</th>
                  <th className="px-3 py-3">Raison</th>
                  <th className="px-3 py-3">Aller-retour</th>
                  <th className="px-3 py-3 text-right">Distance</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECE8]">
                {filteredTrips.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-3 py-3 text-[#4B5563] tabular-nums whitespace-nowrap">
                      {t.date}
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#111827]">
                      {t.departure} → {t.destination}
                    </td>
                    <td className="px-3 py-3 text-[#4B5563]">
                      {t.reason === "Autre" && t.customReason
                        ? `Autre : ${t.customReason}`
                        : t.reason}
                    </td>
                    <td className="px-3 py-3 text-[#4B5563]">
                      {t.roundTrip ? "Oui" : "Non"}
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-[#111827] tabular-nums whitespace-nowrap">
                      {formatKm(t.totalTenthsKm)}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEditForm(t)}
                          aria-label="Modifier le trajet"
                          className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F7F8F6] text-[#4B5563] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deleteMileageTrip(t.id)}
                          aria-label="Supprimer le trajet"
                          className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F7F8F6] text-[#B91C1C] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cartes mobile/tablette (< 1024px) */}
          <div className="lg:hidden space-y-3">
            {filteredTrips.map((t) => (
              <div
                key={t.id}
                className="bg-white border border-[#EAECE8] rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-base text-[#111827]">
                      {t.departure} → {t.destination}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {t.date} ·{" "}
                      {t.reason === "Autre" && t.customReason
                        ? `Autre : ${t.customReason}`
                        : t.reason}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      {t.roundTrip ? "Aller-retour" : "Aller simple"}
                    </p>
                  </div>
                  <p className="font-bold text-base text-[#111827] tabular-nums shrink-0">
                    {formatKm(t.totalTenthsKm)}
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => openEditForm(t)}
                    aria-label="Modifier le trajet"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F7F8F6] text-[#4B5563] flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => deleteMileageTrip(t.id)}
                    aria-label="Supprimer le trajet"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F7F8F6] text-[#B91C1C] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Formulaire Ajouter / Modifier un trajet (1 seul écran, plein écran sur mobile) */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-white md:bg-black/40 flex flex-col md:items-center md:justify-center md:p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full h-full md:h-auto md:max-w-md bg-white md:rounded-2xl md:border md:border-[#EAECE8] flex flex-col justify-between md:shadow-xl overflow-y-auto"
          >
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#111827]">
                  {editingId ? "Modifier le trajet" : "Ajouter un trajet"}
                </h2>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Fermer"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#6B7280] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1">
                  1. Date
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1">
                  2. Départ *
                </label>
                <input
                  type="text"
                  required
                  value={departure}
                  onChange={(e) => setDeparture(e.target.value)}
                  placeholder="Ex. Salon"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1">
                  3. Destination *
                </label>
                <input
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Ex. Fournisseur"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1">
                  4. Raison *
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value as MileageReason)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base bg-white"
                >
                  {MILEAGE_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {reason === "Autre" && (
                <div>
                  <label className="block text-sm font-semibold text-[#374151] mb-1">
                    Précise la raison *
                  </label>
                  <input
                    type="text"
                    required
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Ex. Dépôt banque"
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1">
                  5. Distance de l&apos;aller (km) *
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={distanceStr}
                  onChange={(e) => setDistanceStr(e.target.value)}
                  placeholder="12,5"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#EAECE8] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">
                  6. Aller-retour ?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRoundTrip(true)}
                    className={`min-h-[44px] rounded-xl text-sm font-semibold border cursor-pointer ${
                      roundTrip
                        ? "bg-[#94B432] text-white border-[#94B432]"
                        : "bg-white text-[#374151] border-[#EAECE8]"
                    }`}
                  >
                    Oui (× 2)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoundTrip(false)}
                    className={`min-h-[44px] rounded-xl text-sm font-semibold border cursor-pointer ${
                      !roundTrip
                        ? "bg-[#111827] text-white border-[#111827]"
                        : "bg-white text-[#374151] border-[#EAECE8]"
                    }`}
                  >
                    Non (aller simple)
                  </button>
                </div>
              </div>

              {oneWayTenthsPreview > 0 && (
                <div className="rounded-xl bg-[#F3F8E4] px-4 py-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5C7418]">
                    Total enregistré
                  </span>
                  <span className="text-lg font-bold text-[#111827] tabular-nums">
                    {formatKm(totalPreviewTenths)}
                  </span>
                </div>
              )}

              {!editingId && (
                <label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer text-sm text-[#374151]">
                  <input
                    type="checkbox"
                    checked={saveAsFrequent}
                    onChange={(e) => setSaveAsFrequent(e.target.checked)}
                    className="h-5 w-5 accent-[#94B432]"
                  />
                  <span>Enregistrer comme trajet fréquent</span>
                </label>
              )}
            </div>

            <div className="sticky bottom-0 bg-white border-t border-[#EAECE8] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#94B432] hover:bg-[#83A129] text-white font-bold text-base cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
