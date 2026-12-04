-- ============================================================================
-- BEST 3PL PORTAL — database update: billing, invoices, settings
--
-- How to use: Supabase dashboard -> SQL Editor -> new snippet -> paste this
-- whole file -> Run. Run it once, after schema.sql. It is safe to run again.
--
-- What it adds
--   jobs.billing_status   "unbilled" or "invoiced" (only admins can change it)
--   jobs.invoice_id       which invoice a job was billed on
--   invoices              one row per QuickBooks invoice; can cover many jobs
--   settings              company details, billing email, rates (later)
--   invoice file storage  a private "invoices" bucket only admins can open
-- and fixes "Database error deleting user" when removing a login.
-- ============================================================================

-- ----------------------------------------------- fix: deleting a login ------
-- When a login is deleted, the database clears its name from the clients and
-- jobs it touched. The old "who did what" stamps put the name straight back,
-- which made the delete fail. Now the stamps only apply to changes made by a
-- signed-in person.

create or replace function public.stamp_client()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    if me is not null then new.created_by := me; end if;
  elsif me is not null then
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.stamp_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    if me is not null then
      new.created_by := me;
      new.updated_by := me;
      new.completed_by := case when new.status = 'completed' then me else null end;
    end if;
  elsif me is not null then
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_by := me;
    if new.status = 'completed' and old.status is distinct from 'completed' then
      new.completed_by := me;
    elsif new.status <> 'completed' then
      new.completed_by := null;
    else
      new.completed_by := old.completed_by;
    end if;
  end if;
  if new.status <> 'completed' then
    new.completed_at := null;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- --------------------------------------------------------------- invoices ---

create table if not exists public.invoices (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references public.clients (id) on delete cascade,
  invoice_number  text not null default '',
  invoice_date    date,
  amount          numeric(12, 2),
  notes           text not null default '',
  file_path       text,
  file_name       text,
  created_at      timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete set null
);

create index if not exists invoices_client_id_idx on public.invoices (client_id);

create or replace function public.stamp_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    if me is not null then new.created_by := me; end if;
  elsif me is not null then
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  return new;
end;
$$;

drop trigger if exists stamp_invoice on public.invoices;
create trigger stamp_invoice
  before insert or update on public.invoices
  for each row execute function public.stamp_invoice();

-- --------------------------------------------------- billing on each job ----

alter table public.jobs add column if not exists billing_status text not null default 'unbilled';
alter table public.jobs add column if not exists invoice_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'jobs_billing_status_check') then
    alter table public.jobs
      add constraint jobs_billing_status_check check (billing_status in ('unbilled', 'invoiced'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_invoice_id_fkey') then
    alter table public.jobs
      add constraint jobs_invoice_id_fkey
      foreign key (invoice_id) references public.invoices (id) on delete set null;
  end if;
end $$;

create index if not exists jobs_billing_status_idx on public.jobs (billing_status);
create index if not exists jobs_invoice_id_idx on public.jobs (invoice_id);

-- Only an admin can change a job's billing. Staff edits leave it untouched.
create or replace function public.guard_job_billing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.billing_status := 'unbilled';
    new.invoice_id := null;
  elsif new.billing_status is distinct from old.billing_status
        or new.invoice_id is distinct from old.invoice_id then
    raise exception 'Only an admin can change billing.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_job_billing on public.jobs;
create trigger guard_job_billing
  before insert or update on public.jobs
  for each row execute function public.guard_job_billing();

-- Deleting an invoice puts its jobs back in "ready to bill".
create or replace function public.release_invoice_jobs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.jobs
  set billing_status = 'unbilled', invoice_id = null
  where invoice_id = old.id;
  return old;
end;
$$;

drop trigger if exists release_invoice_jobs on public.invoices;
create trigger release_invoice_jobs
  before delete on public.invoices
  for each row execute function public.release_invoice_jobs();

-- --------------------------------------------------------------- settings ---

create table if not exists public.settings (
  id               int primary key default 1 check (id = 1),
  company_name     text not null default 'Best 3PL',
  company_address  text not null default '',
  company_phone    text not null default '',
  company_email    text not null default '',
  billing_emails   text not null default '',
  rates            jsonb not null default '{}'::jsonb,
  updated_at       timestamptz not null default now()
);

insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ----------------------------------------------------------- access rules ---

alter table public.invoices enable row level security;
alter table public.settings enable row level security;

drop policy if exists "invoices: admin read" on public.invoices;
create policy "invoices: admin read"
  on public.invoices for select to authenticated using (public.is_admin());

drop policy if exists "invoices: admin add" on public.invoices;
create policy "invoices: admin add"
  on public.invoices for insert to authenticated with check (public.is_admin());

drop policy if exists "invoices: admin edit" on public.invoices;
create policy "invoices: admin edit"
  on public.invoices for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "invoices: admin delete" on public.invoices;
create policy "invoices: admin delete"
  on public.invoices for delete to authenticated using (public.is_admin());

drop policy if exists "settings: staff read" on public.settings;
create policy "settings: staff read"
  on public.settings for select to authenticated using (public.is_staff());

drop policy if exists "settings: admin edit" on public.settings;
create policy "settings: admin edit"
  on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.invoices, public.settings from anon;
grant select, insert, update, delete on public.invoices to authenticated;
grant select, update                 on public.settings to authenticated;

revoke execute on function public.stamp_invoice(), public.guard_job_billing(),
                           public.release_invoice_jobs() from public, anon, authenticated;

-- ------------------------------------------------- invoice file storage -----
-- A private folder for invoice PDFs. Only admins can upload, open, or delete.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invoices', 'invoices', false, 20971520,
        array['application/pdf', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "invoice files: admin read" on storage.objects;
create policy "invoice files: admin read"
  on storage.objects for select to authenticated
  using (bucket_id = 'invoices' and public.is_admin());

drop policy if exists "invoice files: admin upload" on storage.objects;
create policy "invoice files: admin upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'invoices' and public.is_admin());

drop policy if exists "invoice files: admin replace" on storage.objects;
create policy "invoice files: admin replace"
  on storage.objects for update to authenticated
  using (bucket_id = 'invoices' and public.is_admin())
  with check (bucket_id = 'invoices' and public.is_admin());

drop policy if exists "invoice files: admin delete" on storage.objects;
create policy "invoice files: admin delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'invoices' and public.is_admin());
