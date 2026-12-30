# Contexte complet du projet — Ma Chaise

Application web (Next.js, TypeScript, Tailwind CSS) de gestion pour coiffeurs et coiffeuses du Québec, pensée mobile-first (`390 px`) et adaptée tablette (`768 px`) et ordinateur (`1024–1440 px`).

> **Dossier du projet** : `c:\Users\Client\Downloads\gestion de salon\ma-chaise`  
> **Classeur Excel initial (toujours intact ailleurs)** : `Kit Coiffeuse - avec equipe.xlsx` dans `c:\Users\Client\Downloads\gestion de salon\`  
> **Langue & formats** : Français du Québec, au « tu », montants `1 448,51 $`, distances `12,5 km`, fuseau `America/Toronto`.

---

## 1. Navigation et écrans actuels

- **Ordinateur (`>= 1024 px`)** — barre latérale gauche dans cet ordre :
  1. **Tableau de bord** (`dashboard`)
  2. **Accueil** (`home`)
  3. **Réservations** (`bookings`)
  4. **Revenus** (`revenues`)
  5. **Dépenses** (`expenses` — avec bascule **Dépenses / Kilométrage**)
  6. **Sommaire annuel** (`annual`)
  - **Réglages** (`settings`) accessible en bas de la barre latérale et via l'icône en haut à droite.
- **Téléphone (`< 768 px`)** — barre fixe en bas à 5 boutons :
  `Accueil`, `Réservations`, `Revenus`, `Dépenses`, `Tableau` (+ icône `Réglages` en haut à droite).

---

## 2. Fonctionnalités implémentées

### A. Finances & Calculs (`src/lib/finance.ts`)
- Tous les montants sont stockés en **cents** (`integer`).
- **Taxes TPS/TVQ** (`calculateTaxes`) :
  - Désactivées par défaut (`salon.taxRegistered = false`).
  - Si activées : `prix_ht = Math.round(montant / 1.14975)`, `TPS = Math.round(prix_ht * 0.05)`, `TVQ = montant - prix_ht - TPS`.
  - Le pourboire n'est jamais taxable.
  - Les valeurs HT/TPS/TVQ sont figées sur chaque revenu au moment de l'enregistrement.
  - Les taxes perçues sont exclues des entrées, du bénéfice et du montant à mettre de côté, et affichées à part.
- **Tableau de bord** (`DashboardScreen.tsx`) : sélecteur de période par calendrier (**Du ... au ...**) via `computePeriodSummary`, Entrées, Dépenses, Bénéfice, À mettre de côté (25 % par défaut, modifiable), Ce qui me reste, Entrées par moyen de paiement (*Interac*, *Comptant*, *Carte*), Dépenses par catégorie (triées du plus élevé au plus bas), Repère TPS/TVQ (masqué si taxes activées).
- **Sommaire annuel** (`AnnualSummaryScreen.tsx`) : sélecteur par calendrier (**Du ... au ...**), totaux de la période (À mettre de côté = somme des 12 mois), graphique en barres avec valeurs au toucher, 12 mois cliquables vers `Tableau de bord`.

### B. Accueil (`src/components/HomeScreen.tsx`)
- Affiche **« Bonjour [nom du salon enregistré] »** (aucun prénom par défaut).
- Deux gros boutons : **Ajouter un revenu** et **Ajouter une dépense**.
- **Reçu aujourd'hui** et **Reçu ce mois-ci**, **Prochain rendez-vous** + **nombre de rendez-vous à confirmer**, **5 dernières entrées** (revenus et dépenses confondus), checklist en 3 étapes pour un nouveau compte.

### C. Factures PDF & Resend (`src/lib/invoice-pdf.ts`, `src/components/InvoiceModal.tsx`, `src/app/api/invoices/send/route.ts`)
- Facture facultative sur chaque revenu (`Sans facture`, `Facture créée`, `Facture envoyée`, `Annulée`).
- Numérotation consécutive unique par salon (`2026-0001`, `2026-0002`, etc.) — un numéro annulé n'est jamais réutilisé.
- Immuable : il faut annuler la facture avant de modifier ou supprimer le revenu lié.
- PDF 1 page (`jsPDF`) avec infos/logo du salon, option *« Réserver ton prochain rendez-vous »* au bas si activée dans Réglages.
- Envoi serveur via **Resend** (`RESEND_API_KEY` côté serveur uniquement, limite 50/jour/salon, `replyTo` du salon, confirmation avant envoi).

### D. Photo du reçu & Export ZIP comptable (`src/lib/receipts.ts`, `src/components/ExpensesScreen.tsx`, `src/lib/accountant-xlsx.ts`)
- Dans `Dépenses` : ajout de reçu facultatif (*Photo*, *Image*, *PDF* ; JPG/PNG/HEIC/PDF max 10 Mo ; compression d'image côté client).
- Voir, remplacer ou supprimer le reçu (avec confirmation), filtre **Reçus manquants**, conservation de la dépense si l'envoi échoue.
- Export comptable : **« Excel seulement »** ou **« Excel et reçus (ZIP) »** (dossier `Reçus/` nommé `YYYY-MM-DD_Categorie_Montant_001.ext` + colonne `Reçu` dans la feuille `Dépenses`).

### E. Onglet Réservations (`src/components/BookingsScreen.tsx`, `src/lib/bookings.ts`, `src/lib/ical-security.ts`, `src/app/api/ical/*`)
- **Lien de réservation** (`https://...`) : Ouvrir, Copier, Partager, Code QR téléchargeable en PNG.
- **Synchronisation calendrier iCal (`.ics`)** :
  - Lecture à sens unique côté serveur, lien chiffré AES-256-GCM (jamais renvoyé en clair au navigateur), blocage SSRF (`http://`, `localhost`, IP privées/internes même après redirection), timeout 10 s, max 2 Mo.
  - Guide Google Agenda intégré, aperçu des 5 prochains événements avant activation, mise à jour toutes les 30 min + bouton *Actualiser*, purge après 90 jours si non lié à un revenu.
  - Sections **À confirmer**, **Aujourd'hui**, **À venir**. Actions : **Ajouter aux revenus** (suggestion du dernier montant, alerte doublon, verrou à 1 revenu max), **Absence**, **Ignorer**.

### F. Kilométrage & Odomètre (`src/lib/mileage.ts`, `src/components/MileageSection.tsx`, `src/components/SettingsScreen.tsx`)
- Bascule **« Dépenses / Kilométrage »** dans `Dépenses`.
- Formulaire sur 1 écran : Date, Départ, Destination, Raison (*Chez une cliente ou un client*, *Achat de produits*, *Formation*, *Autre* avec précision), Distance aller (1 décimale), Aller-retour (Oui/Non doublant la distance), trajets fréquents en 2 touches, aucun GPS, note maison–travail.
- Catégorie *« Essence et entretien du véhicule »* ajoutée aux dépenses.
- **Odomètre** dans `Réglages` (début/fin d'année, validation fin >= début et km pro <= km totaux, rappel 1er janvier) + affichage dans `Sommaire annuel` + feuille **`Kilométrage`** dans l'Excel du comptable.
- Ne modifie jamais les dépenses, le bénéfice ni le montant à mettre de côté.

---

## 3. Base de données Supabase (`supabase/schema.sql`)

Tables avec **RLS activée** par `salon_id` (`owner_id = auth.uid()`):
- `salons`, `revenues`, `expenses`, `invoices`, `invoice_email_logs`
- Bucket privé `receipts` (aucun lien public, politiques Storage par `salon_id`)
- `bookings`, `salon_ical_secrets` (accès serveur uniquement)
- `mileage_trips`, `vehicle_odometers`

---

## 4. Responsive & Qualité vérifiée

- Design conforme à la maquette : fond `#F7F8F6`, cartes `#FFFFFF` (`#EAECE8`), accent vert olive `#94B432`, police `Plus Jakarta Sans` (`tabular-nums`).
- Champs à `16 px` minimum sur téléphone (`< 768 px`), zones tactiles `>= 44 px`, `safe-area` iPhone (`viewportFit: "cover"`), formulaires plein écran sur mobile avec bouton `Enregistrer` collé en bas, tableaux simples sur ordinateur (`lg:`), graphiques interactifs au toucher.
- **Tests unitaires (`npx vitest run`)** : **10/10 réussis** (`finance.test.ts`, `bookings.test.ts`, `receipts.test.ts`, `mileage.test.ts`).
- **Build (`npm run build`)** : **succès sans erreur**.
- **Audit responsive** : **42/42 contrôles OK** sur `360, 390, 430, 768, 1024, 1440 px`.

---

## 5. Ce qui reste à faire / prochains chantiers

1. **Fonction 2 en attente (validée dans le plan, pas encore codée)** : **Rappels d'impôts** (`Mes dates d'impôts` dans `Réglages`, fichiers de dates officielles vérifiées ARC / Revenu Québec, rappels 14 j et 2 j avant à 9 h, bouton *C'est fait*, carte dans `Accueil` et liste dans `Sommaire annuel`).
2. **Autres fonctions mentionnées plus tôt à implémenter / connecter** :
   - **Dépenses récurrentes** (*Se répète chaque mois*, carte *À confirmer* dans `Accueil`, gestion dans `Réglages`).
   - **Rappels quotidiens/mensuels et Résumé automatique du dimanche** (tâches planifiées Supabase + notifications push / courriel).
   - **Import CSV bancaire** (avec refus PDF/images et message explicatif sur l'export CSV bancaire).
   - **Connexion Supabase en production** : créer le projet Supabase, exécuter `supabase/schema.sql`, renseigner `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `RESEND_API_KEY`, `ICAL_ENCRYPTION_KEY`) et déployer sur Vercel.
