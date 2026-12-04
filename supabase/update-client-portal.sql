-- ============================================================================
-- BEST 3PL PORTAL — database update: client portal
--
-- How to use: Supabase dashboard -> SQL Editor -> new snippet -> paste this
-- whole file -> Run. Run it after schema.sql and update-billing.sql.
-- It is safe to run more than once.
--
-- What it adds
--   client logins      a client sees only their own company's orders, deliveries,
--                      messages and invoices, and never internal notes or costs
--   job requests       clients ask for a job; the team accepts or declines
--   job statuses       requested, accepted, in progress, on hold, completed, declined
--   customer notes     a note on each job that the customer can read
--   deliveries         delivery alerts from clients; the team marks them received
--   messages           a conversation between the client and the team
--   notifications      an inbox for every login (also sent by email)
--   client_invites     sign-up links the team creates
--
-- How clients are kept apart from team data
--   The jobs, clients, invoices and settings tables stay closed to client
--   logins. Clients read through the functions below, which return only their
--   own company's rows with internal fields removed.
-- ============================================================================

-- ------------------------------------------------------------- helpers ------

create or replace function public.my_client_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.client_id from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'client'
$$;

-- Removes what a customer should not see from a job's details: freight and
-- labor costs, unless Settings says costs are shared.
create or replace function public.client_safe_details(d jsonb, show_costs boolean)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  result jsonb := coalesce(d, '{}'::jsonb);
  trucks jsonb;
begin
  if jsonb_typeof(result) <> 'object' then
    return '{}'::jsonb;
  end if;
  if coalesce(show_costs, false) then
    return result;
  end if;
  if jsonb_typeof(result #> '{freight,trucks}') = 'array' then
    select coalesce(jsonb_agg(case when jsonb_typeof(t) = 'object' then t - 'cost' else t end), '[]'::jsonb)
      into trucks
      from jsonb_array_elements(result #> '{freight,trucks}') t;
    result := jsonb_set(result, '{freight,trucks}', trucks);
  end if;
  result := result #- '{freight,cost}';
  result := result #- '{labor,otherCost}';
  return result;
end;
$$;

-- ------------------------------------------------------ new columns ---------

alter table public.profiles add column if not exists notify_client_activity boolean not null default true;

alter table public.jobs add column if not exists customer_note text not null default '';
alter table public.jobs add column if not exists request_note  text not null default '';
alter table public.jobs add column if not exists needed_by     date;
alter table public.jobs add column if not exists requested_by  uuid;

alter table public.settings add column if not exists client_show_costs boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'jobs_requested_by_fkey') then
    alter table public.jobs
      add constraint jobs_requested_by_fkey
      foreign key (requested_by) references public.profiles (id) on delete set null;
  end if;
end $$;

-- More statuses than "in progress" and "completed".
alter table public.jobs drop constraint if exists jobs_status_check;
alter table public.jobs
  add constraint jobs_status_check
  check (status in ('requested', 'accepted', 'in_progress', 'on_hold', 'completed', 'declined'));

-- ---------------------------------------------------------- new tables ------

create table if not exists public.deliveries (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references public.clients (id) on delete cascade,
  job_id         uuid references public.jobs (id) on delete set null,
  expected_date  date,
  carrier        text not null default '' check (char_length(carrier) <= 200),
  tracking       text not null default '' check (char_length(tracking) <= 200),
  pallets        int check (pallets is null or pallets between 0 and 100000),
  cartons        int check (cartons is null or cartons between 0 and 10000000),
  notes          text not null default '' check (char_length(notes) <= 4000),
  status         text not null default 'expected' check (status in ('expected', 'received', 'cancelled')),
  received_at    timestamptz,
  received_by    uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  created_by     uuid references public.profiles (id) on delete set null
);
create index if not exists deliveries_client_id_idx on public.deliveries (client_id);

create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.clients (id) on delete cascade,
  job_id       uuid references public.jobs (id) on delete cascade,
  body         text not null check (char_length(body) between 1 and 4000),
  sender_id    uuid references public.profiles (id) on delete set null,
  sender_name  text not null default '',
  from_team    boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists messages_client_id_idx on public.messages (client_id, created_at);
create index if not exists messages_job_id_idx on public.messages (job_id);

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null,
  title       text not null,
  body        text not null default '',
  link        text not null default '',
  created_at  timestamptz not null default now(),
  read_at     timestamptz,
  emailed_at  timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unsent_idx on public.notifications (created_at) where emailed_at is null;

create table if not exists public.client_invites (
  id          uuid primary key default gen_random_uuid(),
  token       text not null unique
              default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
              check (char_length(token) >= 40),
  client_id   uuid references public.clients (id) on delete cascade,
  label       text not null default '' check (char_length(label) <= 200),
  created_at  timestamptz not null default now(),
  created_by  uuid references public.profiles (id) on delete set null,
  expires_at  timestamptz not null default now() + interval '14 days',
  used_at     timestamptz,
  used_by     uuid references public.profiles (id) on delete set null
);

-- ------------------------------------------------- notification helpers -----
-- Only the database's own triggers call these; no login can.

create or replace function public.notify_team(p_kind text, p_title text, p_body text, p_link text, p_skip uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select p.id, p_kind, left(p_title, 200), left(coalesce(p_body, ''), 1000), p_link
  from public.profiles p
  where p.role in ('admin', 'staff')
    and p.notify_client_activity
    and p.id is distinct from p_skip
$$;

create or replace function public.notify_client(p_client uuid, p_kind text, p_title text, p_body text, p_link text, p_skip uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select p.id, p_kind, left(p_title, 200), left(coalesce(p_body, ''), 1000), p_link
  from public.profiles p
  where p.role = 'client'
    and p.client_id = p_client
    and p.id is distinct from p_skip
$$;

create or replace function public.client_display_name(p_client uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select coalesce(nullif(c.business_name, ''), nullif(c.contact_name, '')) from public.clients c where c.id = p_client),
    'A client')
$$;

-- ------------------------------------------------------------ triggers ------

-- Jobs: tell the team about new requests, and the customer about progress.
create or replace function public.on_job_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me    uuid := (select auth.uid());
  cname text := public.client_display_name(new.client_id);
  ref   text := case when new.reference <> '' then ' (' || new.reference || ')' else '' end;
  t     text;
begin
  if tg_op = 'INSERT' then
    if new.status = 'requested' then
      perform public.notify_team('job_request', 'New job request from ' || cname,
        nullif(concat_ws(' — ', nullif(new.reference, ''), nullif(new.request_note, '')), ''),
        '/jobs/' || new.id, me);
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    t := case new.status
      when 'accepted'    then 'Your job request was accepted'
      when 'declined'    then 'Your job request was declined'
      when 'on_hold'     then 'Your job is on hold'
      when 'in_progress' then 'Your job is in progress'
      when 'completed'   then 'Your job is complete'
      else null end;
    if t is not null then
      perform public.notify_client(new.client_id, 'job_status', t || ref, new.customer_note, '/orders/' || new.id, me);
    end if;
    if new.status = 'completed' then
      -- In the portal only: billing already gets the detailed completion email.
      insert into public.notifications (user_id, kind, title, body, link, emailed_at)
      select p.id, 'ready_to_bill', cname || ': job ready to bill' , coalesce(nullif(new.reference, ''), ''), '/jobs/' || new.id, now()
      from public.profiles p
      where p.role = 'admin' and p.id is distinct from me;
    end if;
  elsif new.customer_note is distinct from old.customer_note and new.customer_note <> '' then
    perform public.notify_client(new.client_id, 'job_note', 'New note on your job' || ref, new.customer_note, '/orders/' || new.id, me);
  end if;
  return new;
end;
$$;

drop trigger if exists on_job_change on public.jobs;
create trigger on_job_change
  after insert or update on public.jobs
  for each row execute function public.on_job_change();

-- Messages: stamp who sent it, check it belongs, and notify the other side.
create or replace function public.stamp_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  p  record;
begin
  if me is not null then
    select role, full_name, client_id into p from public.profiles where id = me;
    if p.role in ('admin', 'staff') then
      new.from_team := true;
      new.sender_name := coalesce(nullif(p.full_name, ''), 'Best 3PL team');
    elsif p.role = 'client' and p.client_id is not null then
      new.from_team := false;
      new.client_id := p.client_id;
      new.sender_name := coalesce(nullif(p.full_name, ''), 'Customer');
    else
      raise exception 'Not allowed.';
    end if;
    new.sender_id := me;
    new.created_at := now();
  end if;
  if new.job_id is not null
     and not exists (select 1 from public.jobs j where j.id = new.job_id and j.client_id = new.client_id) then
    raise exception 'That job belongs to a different client.';
  end if;
  return new;
end;
$$;

drop trigger if exists stamp_message on public.messages;
create trigger stamp_message
  before insert on public.messages
  for each row execute function public.stamp_message();

create or replace function public.on_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.from_team then
    perform public.notify_client(new.client_id, 'message', 'New message from Best 3PL', new.body,
      case when new.job_id is null then '/messages' else '/orders/' || new.job_id end, new.sender_id);
  else
    perform public.notify_team('message', 'Message from ' || public.client_display_name(new.client_id), new.body,
      case when new.job_id is null then '/clients/' || new.client_id else '/jobs/' || new.job_id end, new.sender_id);
  end if;
  return new;
end;
$$;

drop trigger if exists on_message on public.messages;
create trigger on_message
  after insert on public.messages
  for each row execute function public.on_message();

-- Deliveries: clients can only create "expected" alerts for their own company.
create or replace function public.stamp_delivery()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me  uuid := (select auth.uid());
  cid uuid := public.my_client_id();
begin
  if tg_op = 'INSERT' then
    if me is not null then new.created_by := me; end if;
    if cid is not null then
      new.client_id := cid;
      new.status := 'expected';
      new.received_at := null;
      new.received_by := null;
    end if;
  else
    new.client_id := old.client_id;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    if new.status = 'received' and old.status <> 'received' then
      new.received_at := now();
      if me is not null then new.received_by := me; end if;
    elsif new.status <> 'received' then
      new.received_at := null;
      new.received_by := null;
    end if;
  end if;
  if new.job_id is not null
     and not exists (select 1 from public.jobs j where j.id = new.job_id and j.client_id = new.client_id) then
    new.job_id := null;
  end if;
  return new;
end;
$$;

drop trigger if exists stamp_delivery on public.deliveries;
create trigger stamp_delivery
  before insert or update on public.deliveries
  for each row execute function public.stamp_delivery();

create or replace function public.on_delivery()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    if public.my_client_id() is not null then
      perform public.notify_team('delivery', 'Delivery alert from ' || public.client_display_name(new.client_id),
        nullif(concat_ws(' · ',
          case when new.expected_date is not null then 'Expected ' || to_char(new.expected_date, 'Mon FMDD') end,
          nullif(new.carrier, ''), nullif(new.tracking, ''),
          case when new.pallets is not null then new.pallets || ' pallets' end), ''),
        '/requests/deliveries', me);
    end if;
  elsif new.status = 'received' and old.status <> 'received' then
    perform public.notify_client(new.client_id, 'delivery', 'Your delivery was received',
      nullif(concat_ws(' · ', nullif(new.carrier, ''), nullif(new.tracking, '')), ''), '/deliveries', me);
    -- Auto status: stock arriving starts an accepted job.
    if new.job_id is not null then
      update public.jobs set status = 'in_progress' where id = new.job_id and status = 'accepted';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_delivery on public.deliveries;
create trigger on_delivery
  after insert or update on public.deliveries
  for each row execute function public.on_delivery();

-- Invoices: the customer hears about each new invoice.
create or replace function public.on_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_client(new.client_id, 'invoice',
    'New invoice' || case when new.invoice_number <> '' then ' #' || new.invoice_number else '' end,
    case when new.amount is not null then 'Amount: $' || to_char(new.amount, 'FM999,999,990.00') else '' end,
    '/invoices', (select auth.uid()));
  return new;
end;
$$;

drop trigger if exists on_invoice on public.invoices;
create trigger on_invoice
  after insert on public.invoices
  for each row execute function public.on_invoice();

-- A client finishing sign-up: tell the team.
create or replace function public.on_client_joined()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role = 'client' and new.client_id is not null
     and (old.role is distinct from new.role or old.client_id is distinct from new.client_id) then
    perform public.notify_team('client_joined',
      public.client_display_name(new.client_id) || ' joined the portal',
      coalesce(nullif(new.full_name, ''), new.email) || ' created a client login.',
      '/clients/' || new.client_id, null);
  end if;
  return new;
end;
$$;

drop trigger if exists on_client_joined on public.profiles;
create trigger on_client_joined
  after update on public.profiles
  for each row execute function public.on_client_joined();

-- Invites: record who made each link.
create or replace function public.stamp_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    new.created_by := (select auth.uid());
    new.created_at := now();
    new.expires_at := now() + interval '14 days';
    new.used_at := null;
    new.used_by := null;
    new.token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  end if;
  return new;
end;
$$;

drop trigger if exists stamp_invite on public.client_invites;
create trigger stamp_invite
  before insert on public.client_invites
  for each row execute function public.stamp_invite();

-- -------------------------------------------- what a client can read --------

create or replace function public.client_company()
returns table (id uuid, business_name text, contact_name text, phone text, email text, address text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.business_name, c.contact_name, c.phone, c.email, c.address
  from public.clients c where c.id = public.my_client_id()
$$;

create or replace function public.client_jobs()
returns table (
  id uuid, job_date date, reference text, status text, completed_at date, details jsonb,
  customer_note text, request_note text, needed_by date, billing_status text, invoice_id uuid,
  created_at timestamptz, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select j.id, j.job_date, j.reference, j.status, j.completed_at,
         public.client_safe_details(j.details, (select s.client_show_costs from public.settings s where s.id = 1)),
         j.customer_note, j.request_note, j.needed_by, j.billing_status, j.invoice_id,
         j.created_at, j.updated_at
  from public.jobs j
  where j.client_id = public.my_client_id()
  order by j.created_at desc
$$;

create or replace function public.client_invoices()
returns table (
  id uuid, invoice_number text, invoice_date date, amount numeric,
  file_path text, file_name text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.invoice_number, i.invoice_date, i.amount, i.file_path, i.file_name, i.created_at
  from public.invoices i
  where i.client_id = public.my_client_id()
  order by i.created_at desc
$$;

-- -------------------------------------------- what a client can change ------

create or replace function public.client_request_job(p_reference text, p_needed_by date, p_details jsonb, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid    uuid := public.my_client_id();
  new_id uuid;
begin
  if cid is null then
    raise exception 'Only a client login can request a job.';
  end if;
  if pg_column_size(coalesce(p_details, '{}'::jsonb)) > 20000 then
    raise exception 'That request is too large.';
  end if;
  if (select count(*) from public.jobs j where j.client_id = cid and j.status = 'requested') >= 25 then
    raise exception 'You have a lot of requests waiting already. Please message the team.';
  end if;
  insert into public.jobs (client_id, job_date, reference, status, details, request_note, needed_by, requested_by)
  values (cid, current_date, left(coalesce(p_reference, ''), 200), 'requested',
          public.client_safe_details(p_details, false), left(coalesce(p_note, ''), 4000),
          p_needed_by, (select auth.uid()))
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.client_update_company(
  p_business_name text, p_contact_name text, p_phone text, p_email text, p_address text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := public.my_client_id();
begin
  if cid is null then
    raise exception 'Only a client login can do that.';
  end if;
  if coalesce(trim(p_business_name), '') = '' then
    raise exception 'Add a business name.';
  end if;
  update public.clients set
    business_name = left(trim(p_business_name), 200),
    contact_name  = left(coalesce(p_contact_name, ''), 200),
    phone         = left(coalesce(p_phone, ''), 60),
    email         = left(coalesce(p_email, ''), 200),
    address       = left(coalesce(p_address, ''), 1000)
  where id = cid;
end;
$$;

-- ------------------------------------------------------- access rules -------

alter table public.deliveries     enable row level security;
alter table public.messages       enable row level security;
alter table public.notifications  enable row level security;
alter table public.client_invites enable row level security;

drop policy if exists "deliveries: team or own company reads" on public.deliveries;
create policy "deliveries: team or own company reads"
  on public.deliveries for select to authenticated
  using (public.is_staff() or client_id = public.my_client_id());

drop policy if exists "deliveries: team or own company adds" on public.deliveries;
create policy "deliveries: team or own company adds"
  on public.deliveries for insert to authenticated
  with check (public.is_staff() or client_id = public.my_client_id());

drop policy if exists "deliveries: team edits" on public.deliveries;
create policy "deliveries: team edits"
  on public.deliveries for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists "deliveries: team deletes" on public.deliveries;
create policy "deliveries: team deletes"
  on public.deliveries for delete to authenticated
  using (public.is_staff());

drop policy if exists "messages: team or own company reads" on public.messages;
create policy "messages: team or own company reads"
  on public.messages for select to authenticated
  using (public.is_staff() or client_id = public.my_client_id());

drop policy if exists "messages: team or own company sends" on public.messages;
create policy "messages: team or own company sends"
  on public.messages for insert to authenticated
  with check (public.is_staff() or client_id = public.my_client_id());

drop policy if exists "notifications: read own" on public.notifications;
create policy "notifications: read own"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "notifications: mark own read" on public.notifications;
create policy "notifications: mark own read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "invites: team reads" on public.client_invites;
create policy "invites: team reads"
  on public.client_invites for select to authenticated using (public.is_staff());

drop policy if exists "invites: team creates" on public.client_invites;
create policy "invites: team creates"
  on public.client_invites for insert to authenticated with check (public.is_staff());

drop policy if exists "invites: team deletes" on public.client_invites;
create policy "invites: team deletes"
  on public.client_invites for delete to authenticated using (public.is_staff());

-- A client may open invoice files stored under their own company's folder.
drop policy if exists "invoice files: client reads own" on storage.objects;
create policy "invoice files: client reads own"
  on storage.objects for select to authenticated
  using (bucket_id = 'invoices'
         and public.my_client_id() is not null
         and split_part(name, '/', 1) = public.my_client_id()::text);

-- ------------------------------------------------------- permissions --------

revoke all on public.deliveries, public.messages, public.notifications, public.client_invites from anon;

grant select, insert, update, delete on public.deliveries     to authenticated;
grant select, insert                 on public.messages       to authenticated;
grant select                         on public.notifications  to authenticated;
grant update (read_at)               on public.notifications  to authenticated;
grant select, insert, delete         on public.client_invites to authenticated;

revoke execute on function
  public.my_client_id(), public.client_company(), public.client_jobs(), public.client_invoices(),
  public.client_request_job(text, date, jsonb, text),
  public.client_update_company(text, text, text, text, text),
  public.client_safe_details(jsonb, boolean)
  from public, anon;
grant execute on function
  public.my_client_id(), public.client_company(), public.client_jobs(), public.client_invoices(),
  public.client_request_job(text, date, jsonb, text),
  public.client_update_company(text, text, text, text, text),
  public.client_safe_details(jsonb, boolean)
  to authenticated;

revoke execute on function
  public.notify_team(text, text, text, text, uuid),
  public.notify_client(uuid, text, text, text, text, uuid),
  public.client_display_name(uuid),
  public.on_job_change(), public.stamp_message(), public.on_message(),
  public.stamp_delivery(), public.on_delivery(), public.on_invoice(),
  public.on_client_joined(), public.stamp_invite()
  from public, anon, authenticated;
