-- Schéma Supabase pour Ma Chaise (RLS activée sur toutes les tables)
create extension if not exists "pgcrypto";

create table if not exists public.salons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  first_name text not null default '',
  salon_name text not null default 'Mon Salon',
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  logo_data_url text,
  thank_you_note text not null default 'Merci de ta confiance ! Au plaisir de te revoir bientôt.',
  tax_registered boolean not null default false,
  tps_number text not null default '',
  tvq_number text not null default '',
  tax_reserve_rate_bps integer not null default 2500,
  booking_url text not null default '',
  show_booking_on_invoice boolean not null default false,
  timezone text not null default 'America/Toronto',
  created_at timestamptz not null default now()
);

create table if not exists public.revenues (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  revenue_date date not null,
  service text not null,
  entered_amount_cents integer not null check (entered_amount_cents >= 0),
  pre_tax_cents integer not null check (pre_tax_cents >= 0),
  tps_cents integer not null default 0 check (tps_cents >= 0),
  tvq_cents integer not null default 0 check (tvq_cents >= 0),
  tip_cents integer not null default 0 check (tip_cents >= 0),
  payment_method text not null check (payment_method in ('Interac', 'Comptant', 'Carte', 'Autre')),
  tax_registered_at_creation boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  expense_date date not null,
  category text not null,
  description text not null,
  amount_cents integer not null check (amount_cents >= 0),
  has_receipt boolean not null default true,
  receipt_path text,
  receipt_name text,
  receipt_mime text,
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  revenue_id uuid not null references public.revenues(id) on delete restrict,
  invoice_number text not null,
  issued_at date not null default current_date,
  client_name text not null,
  client_email text,
  status text not null default 'created' check (status in ('created', 'sent', 'cancelled')),
  cancelled_at date,
  created_at timestamptz not null default now(),
  unique (salon_id, invoice_number)
);

-- Empêche la réutilisation d'un numéro et limite les envois à 50/jour/salon
create table if not exists public.invoice_email_logs (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  recipient_email text not null,
  sent_at timestamptz not null default now()
);

-- Sécurité par ligne (RLS) : chaque salon voit uniquement ses données
alter table public.salons enable row level security;
alter table public.revenues enable row level security;
alter table public.expenses enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_email_logs enable row level security;

create policy "salon_owner_select" on public.salons
  for select using (owner_id = auth.uid());
create policy "salon_owner_insert" on public.salons
  for insert with check (owner_id = auth.uid());
create policy "salon_owner_update" on public.salons
  for update using (owner_id = auth.uid());

create policy "revenues_salon_isolation" on public.revenues
  for all using (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  )
  with check (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  );

create policy "expenses_salon_isolation" on public.expenses
  for all using (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  )
  with check (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  );

create policy "invoices_salon_isolation" on public.invoices
  for all using (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  )
  with check (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  );

create policy "email_logs_salon_isolation" on public.invoice_email_logs
  for all using (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  )
  with check (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  );

-- Stockage privé des reçus (aucun lien public, isolation par dossier salon_id)
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

create policy "receipts_salon_select" on storage.objects
  for select using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] in (
      select id::text from public.salons where owner_id = auth.uid()
    )
  );

create policy "receipts_salon_insert" on storage.objects
  for insert with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] in (
      select id::text from public.salons where owner_id = auth.uid()
    )
  );

create policy "receipts_salon_update" on storage.objects
  for update using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] in (
      select id::text from public.salons where owner_id = auth.uid()
    )
  );

create policy "receipts_salon_delete" on storage.objects
  for delete using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] in (
      select id::text from public.salons where owner_id = auth.uid()
    )
  );

-- Rendez-vous synchronisés (aucune description, aucun invité, aucune coordonnée)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  external_uid text not null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  calendar_status text not null default 'confirmed' check (calendar_status in ('confirmed', 'cancelled')),
  resolution text not null default 'pending' check (resolution in ('pending', 'confirmed', 'no_show', 'ignored')),
  linked_revenue_id uuid references public.revenues(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (salon_id, external_uid)
);

-- Lien iCal chiffré (accès serveur uniquement, jamais exposé au navigateur)
create table if not exists public.salon_ical_secrets (
  salon_id uuid primary key references public.salons(id) on delete cascade,
  encrypted_url text not null,
  masked_url text not null,
  last_synced_at timestamptz
);

alter table public.bookings enable row level security;
alter table public.salon_ical_secrets enable row level security;

create policy "bookings_salon_isolation" on public.bookings
  for all using (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  )
  with check (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  );

-- Kilométrage professionnel (jamais une dépense)
create table if not exists public.mileage_trips (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  trip_date date not null,
  departure text not null,
  destination text not null,
  reason text not null,
  custom_reason text,
  one_way_tenths_km integer not null check (one_way_tenths_km > 0),
  round_trip boolean not null default false,
  total_tenths_km integer not null check (total_tenths_km > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.vehicle_odometers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  year integer not null,
  start_km integer,
  end_km integer,
  unique (salon_id, year)
);

alter table public.mileage_trips enable row level security;
alter table public.vehicle_odometers enable row level security;

create policy "mileage_salon_isolation" on public.mileage_trips
  for all using (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  )
  with check (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  );

create policy "odometer_salon_isolation" on public.vehicle_odometers
  for all using (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  )
  with check (
    salon_id in (select id from public.salons where owner_id = auth.uid())
  );
