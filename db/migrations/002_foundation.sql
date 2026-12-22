-- Bethel MYF, phase 1: people, roles, programmes, attendance, finances.
--
-- Rules this file enforces, so the website cannot get them wrong:
--   * A person has one role. Money access is a separate, named permission.
--   * Only a super admin appoints admins or grants permissions.
--   * There is always at least one super admin.
--   * Finance entries are voided, never edited or deleted.
--   * Every change to people, access, programmes or money is logged.

-- Who the website is acting for. Every query first switches, for that one
-- transaction, to one of these two roles, which can do only what is granted
-- below. See lib/run-as.ts.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'myf_visitor') then
    create role myf_visitor nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'myf_signed_in') then
    create role myf_signed_in nologin;
  end if;
  execute format('grant myf_visitor, myf_signed_in to %I with set true, inherit false', current_user);
end $$;
grant usage on schema public to myf_visitor, myf_signed_in;

create function public.current_user_id() returns uuid
language sql stable set search_path = '' as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

create type public.app_role as enum ('member', 'executive', 'admin', 'super_admin');
create type public.member_status as enum ('waiting', 'active', 'away', 'declined');
create type public.permission as enum ('fellowship_finances', 'shop_manager', 'shop_finances');
create type public.programme_kind as enum ('programme', 'social', 'church');
create type public.part_reply as enum ('asked', 'confirmed', 'declined');
create type public.entry_kind as enum ('income', 'expense');

-- People ---------------------------------------------------------------

-- A member record can exist before the person has a login (imported from the
-- Sheets, or added by an executive), so user_id may be empty.
create table public.members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.auth_users (id) on delete set null,
  first_name text not null check (length(trim(first_name)) between 1 and 80),
  last_name text not null check (length(trim(last_name)) between 1 and 80),
  phone text check (phone is null or length(phone) between 7 and 20),
  birth_day int check (birth_day between 1 and 31),
  birth_month int check (birth_month between 1 and 12),
  team text check (team is null or length(team) <= 60),
  status public.member_status not null default 'waiting',
  adult_confirmed boolean not null default false,
  feature_birthday boolean not null default false,
  photo_consent boolean not null default false,
  joined_on date,
  created_at timestamptz not null default now(),
  constraint birthday_complete check ((birth_day is null) = (birth_month is null)),
  -- 2000 is a leap year, so 29 February is allowed and 31 April is not.
  constraint birthday_real check (
    birth_day is null or birth_day <= extract(day from
      (make_date(2000, birth_month, 1) + interval '1 month' - interval '1 day'))
  )
);

-- One role per login. No row means no access beyond the public pages.
create table public.user_roles (
  user_id uuid primary key references public.auth_users (id) on delete cascade,
  role public.app_role not null default 'member'
);

create table public.user_permissions (
  user_id uuid not null references public.auth_users (id) on delete cascade,
  permission public.permission not null,
  granted_by uuid default public.current_user_id() references public.auth_users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, permission)
);

-- Programmes -----------------------------------------------------------

create table public.programmes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 120),
  summary text check (length(summary) <= 300),
  kind public.programme_kind not null default 'programme',
  held_on date not null,
  starts_at time,
  time_note text check (length(time_note) <= 80),
  venue text check (length(venue) <= 120),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.programmes (held_on);

create table public.programme_parts (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  starts_at time,
  title text not null check (length(trim(title)) between 1 and 120),
  member_id uuid references public.members (id) on delete set null,
  reply public.part_reply not null default 'asked',
  created_at timestamptz not null default now()
);
create index on public.programme_parts (programme_id);
create index on public.programme_parts (member_id);

create table public.rsvps (
  programme_id uuid not null references public.programmes (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (programme_id, member_id)
);

create table public.attendance (
  programme_id uuid not null references public.programmes (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  recorded_by uuid default public.current_user_id() references public.auth_users (id) on delete set null,
  recorded_at timestamptz not null default now(),
  primary key (programme_id, member_id)
);

-- Money ----------------------------------------------------------------

-- Amounts are whole pesewas, so sums are always exact.
create table public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  description text not null check (length(trim(description)) between 1 and 200),
  kind public.entry_kind not null,
  amount_pesewas bigint not null check (amount_pesewas between 1 and 100000000000),
  dues_member_id uuid references public.members (id) on delete restrict,
  dues_year int check (dues_year between 2000 and 2100),
  recorded_by uuid not null default public.current_user_id() references public.auth_users (id) on delete restrict,
  recorded_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.auth_users (id) on delete restrict,
  void_reason text,
  constraint dues_complete check (
    (dues_member_id is null) = (dues_year is null)
    and (dues_member_id is null or kind = 'income')
  ),
  constraint void_complete check (
    (voided_at is null and voided_by is null and void_reason is null)
    or (voided_at is not null and voided_by is not null and length(trim(void_reason)) > 0)
  )
);
create index on public.finance_entries (entry_date);
create index on public.finance_entries (dues_member_id);

create table public.dues_rates (
  year int primary key check (year between 2000 and 2100),
  amount_pesewas bigint not null check (amount_pesewas > 0)
);

-- Site -----------------------------------------------------------------

-- Public links, plus the WhatsApp link, which only approved members can read.
create table public.site_links (
  name text primary key check (name in ('facebook', 'tiktok', 'whatsapp')),
  url text not null check (url ~ '^https://'),
  members_only boolean not null default false,
  constraint whatsapp_is_private check (name <> 'whatsapp' or members_only)
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,
  table_name text not null,
  old_row jsonb,
  new_row jsonb
);

-- Who is asking --------------------------------------------------------
-- security definer, so the access rules can read the role tables without
-- triggering those tables' own rules.

create function public.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select r.role from public.user_roles r
  join public.members m on m.user_id = r.user_id
  where r.user_id = (select public.current_user_id()) and m.status in ('active', 'away')
$$;

create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.my_role() is not null
$$;

create function public.is_executive() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('executive', 'admin', 'super_admin'), false)
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('admin', 'super_admin'), false)
$$;

create function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() = 'super_admin', false)
$$;

-- A permission only counts while the holder is still an executive or above.
create function public.can(p public.permission) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_executive() and (public.is_super_admin() or exists (
    select 1 from public.user_permissions
    where user_id = (select public.current_user_id()) and permission = p))
$$;

create function public.my_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.members where user_id = (select public.current_user_id())
$$;

-- Guards ---------------------------------------------------------------

-- People edit their own details, but not their own approval or team.
-- Only an admin approves, declines or links an account.
create function public.guard_member_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select public.current_user_id()) is null then return new; end if; -- setup and imports
  -- Set only inside approve_member and request_to_join, for that transaction.
  if current_setting('bethel.linking', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    if new.user_id is not null then
      raise exception 'An account is linked by asking to join' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'An account link cannot be changed here' using errcode = '42501';
  end if;
  if not public.is_executive() and (
      new.status, new.team, new.joined_on, new.adult_confirmed, new.created_at)
      is distinct from (old.status, old.team, old.joined_on, old.adult_confirmed, old.created_at) then
    raise exception 'Only an executive can change this' using errcode = '42501';
  end if;
  if new.status is distinct from old.status and old.user_id is not null
      and not public.is_admin() then
    raise exception 'Only an admin can change the status of an account' using errcode = '42501';
  end if;
  -- An ordinary admin must not be able to lock out a super admin.
  if new.status is distinct from old.status and not public.is_super_admin()
      and exists (select 1 from public.user_roles r
        where r.user_id = old.user_id and r.role in ('admin', 'super_admin')) then
    raise exception 'Only a super admin can change this person' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_member_change before insert or update on public.members
  for each row execute function public.guard_member_change();

create function public.guard_role_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select public.current_user_id()) is not null and not public.is_super_admin() then
    if (tg_op <> 'INSERT' and old.role in ('admin', 'super_admin'))
       or (tg_op <> 'DELETE' and new.role in ('admin', 'super_admin')) then
      raise exception 'Only a super admin can appoint or change admins' using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger guard_role_change before insert or update or delete on public.user_roles
  for each row execute function public.guard_role_change();

-- Checked after the change, with a lock so two people cannot each remove
-- the other at the same moment.
create function public.keep_a_super_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('bethel_super_admin'));
  if not exists (
    select 1 from public.user_roles r join public.members m on m.user_id = r.user_id
    where r.role = 'super_admin' and m.status in ('active', 'away')
  ) then
    raise exception 'There must always be at least one super admin' using errcode = '23514';
  end if;
  return null;
end $$;
create trigger keep_a_super_admin after update or delete on public.user_roles
  for each row when (old.role = 'super_admin')
  execute function public.keep_a_super_admin();
create trigger keep_a_super_admin_member after update on public.members
  for each row when (old.status in ('active', 'away') and new.status not in ('active', 'away'))
  execute function public.keep_a_super_admin();
create trigger keep_a_super_admin_delete after delete on public.members
  for each row when (old.user_id is not null)
  execute function public.keep_a_super_admin();

-- Giving a part to someone else means asking again.
create function public.ask_again() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.member_id is distinct from old.member_id then new.reply := 'asked'; end if;
  return new;
end $$;
create trigger ask_again before update on public.programme_parts
  for each row execute function public.ask_again();

create function public.guard_finance_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Finance entries are voided, not deleted' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    if (select public.current_user_id()) is not null then
      new.recorded_by := (select public.current_user_id());
      new.recorded_at := now();
      new.voided_at := null; new.voided_by := null; new.void_reason := null;
    end if;
    return new;
  end if;
  if old.voided_at is not null then
    raise exception 'This entry is already voided' using errcode = '42501';
  end if;
  if (to_jsonb(new) - '{voided_at,voided_by,void_reason}'::text[])
     is distinct from (to_jsonb(old) - '{voided_at,voided_by,void_reason}'::text[]) then
    raise exception 'Finance entries cannot be edited. Void it and add a new one' using errcode = '42501';
  end if;
  new.voided_at := now();
  new.voided_by := coalesce((select public.current_user_id()), new.voided_by);
  return new;
end $$;
create trigger guard_finance_entry before insert or update or delete on public.finance_entries
  for each row execute function public.guard_finance_entry();

create function public.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (actor, action, table_name, old_row, new_row)
  values ((select public.current_user_id()), tg_op, tg_table_name,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['members','user_roles','user_permissions','programmes',
    'programme_parts','finance_entries','dues_rates','site_links'] loop
    execute format('create trigger audit after insert or update or delete on public.%I
      for each row execute function public.write_audit()', t);
  end loop;
end $$;

-- What the website asks for --------------------------------------------

-- Join request. Runs as the signed-in person, once.
create function public.request_to_join(
  first_name text, last_name text, phone text, birth_day int, birth_month int,
  over_18 boolean, feature_birthday boolean
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select public.current_user_id()) is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if over_18 is not true then
    raise exception 'Membership accounts are for people aged 18 and over' using errcode = '23514';
  end if;
  perform set_config('bethel.linking', 'on', true);
  insert into public.members (user_id, first_name, last_name, phone, birth_day, birth_month,
    adult_confirmed, feature_birthday)
  values ((select public.current_user_id()), trim(request_to_join.first_name), trim(request_to_join.last_name),
    nullif(trim(request_to_join.phone), ''), request_to_join.birth_day, request_to_join.birth_month,
    true, coalesce(request_to_join.feature_birthday, false));
  perform set_config('bethel.linking', 'off', true);
end $$;

-- Approve a request. If the person is already in the imported records, pass
-- that record and the login is attached to it, keeping its history.
create function public.approve_member(request_id uuid, existing_id uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare req public.members;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can approve members' using errcode = '42501';
  end if;
  select * into req from public.members
    where id = request_id and status = 'waiting' and user_id is not null for update;
  if not found then
    raise exception 'That request is no longer waiting' using errcode = 'P0002';
  end if;
  if existing_id is not null then
    perform 1 from public.members
      where id = existing_id and user_id is null and status in ('active', 'away') for update;
    if not found then
      raise exception 'That record already has a login, or is not a current member' using errcode = 'P0002';
    end if;
    -- The person's own answers win; the record keeps its history and team.
    perform set_config('bethel.linking', 'on', true);
    delete from public.members where id = request_id;
    update public.members set user_id = req.user_id, status = 'active',
      first_name = req.first_name, last_name = req.last_name,
      phone = coalesce(req.phone, phone),
      birth_day = coalesce(req.birth_day, birth_day),
      birth_month = coalesce(req.birth_month, birth_month),
      adult_confirmed = req.adult_confirmed, feature_birthday = req.feature_birthday
      where id = existing_id;
    perform set_config('bethel.linking', 'off', true);
  else
    update public.members set status = 'active', joined_on = coalesce(joined_on, current_date)
      where id = request_id;
  end if;
  insert into public.user_roles (user_id, role) values (req.user_id, 'member')
    on conflict (user_id) do nothing;
end $$;

-- The very first super admin, when nobody could approve them. Called only by
-- the website itself, for the one confirmed email named in its settings, and
-- it does nothing once the fellowship has a super admin.
create function public.claim_first_super_admin(who uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('bethel_super_admin'));
  if exists (select 1 from public.user_roles where role = 'super_admin') then return false; end if;
  update public.members set status = 'active', joined_on = coalesce(joined_on, current_date)
    where user_id = who;
  if not found then return false; end if;
  insert into public.user_roles (user_id, role) values (who, 'super_admin')
    on conflict (user_id) do update set role = 'super_admin';
  return true;
end $$;

-- Headline numbers for the home page: counts only, no names.
create function public.public_stats() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'members', (select count(*) from public.members where status in ('active', 'away')),
    'joined_this_year', (select count(*) from public.members
      where status in ('active', 'away') and date_trunc('year', joined_on) = date_trunc('year', current_date)),
    'programmes_this_year', (select count(*) from public.programmes
      where published and kind <> 'church' and date_trunc('year', held_on) = date_trunc('year', current_date)),
    'last_attendance', (select count(*) from public.attendance where programme_id = (
      select p.id from public.programmes p where p.held_on <= current_date
        and exists (select 1 from public.attendance a where a.programme_id = p.id)
      order by p.held_on desc limit 1)))
$$;

-- This month's birthdays: first name, day and month, and only with consent.
create function public.birthdays_this_month()
returns table (first_name text, birth_day int, birth_month int)
language sql stable security definer set search_path = '' as $$
  select m.first_name, m.birth_day, m.birth_month from public.members m
  where m.status = 'active' and m.feature_birthday
    and m.birth_month = extract(month from current_date)
  order by m.birth_day, m.first_name
$$;

-- A member's own dues for a year.
create function public.my_dues(for_year int)
returns table (due_pesewas bigint, paid_pesewas bigint)
language sql stable security definer set search_path = '' as $$
  select (select amount_pesewas from public.dues_rates where year = for_year),
    coalesce((select sum(amount_pesewas) from public.finance_entries
      where dues_member_id = public.my_member_id() and dues_year = for_year
        and voided_at is null), 0)::bigint
  where public.is_member()
$$;

-- Totals are added up here, so they stay right however long the records get.
create function public.finance_month(month_start date)
returns table (opening bigint, money_in bigint, money_out bigint)
language sql stable security definer set search_path = '' as $$
  select
    coalesce(sum(case when kind = 'income' then amount_pesewas else -amount_pesewas end)
      filter (where entry_date < month_start), 0)::bigint,
    coalesce(sum(amount_pesewas) filter (where kind = 'income' and entry_date >= month_start), 0)::bigint,
    coalesce(sum(amount_pesewas) filter (where kind = 'expense' and entry_date >= month_start), 0)::bigint
  from public.finance_entries
  where voided_at is null and entry_date < (month_start + interval '1 month')
    and public.can('fellowship_finances')
$$;

create function public.dues_paid(for_year int)
returns table (member_id uuid, paid_pesewas bigint)
language sql stable security definer set search_path = '' as $$
  select dues_member_id, sum(amount_pesewas)::bigint from public.finance_entries
  where dues_year = for_year and voided_at is null and public.can('fellowship_finances')
  group by dues_member_id
$$;

-- A member answers for their own part and changes nothing else about it.
create function public.reply_to_part(part_id uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.programme_parts
    set reply = (case when accept then 'confirmed' else 'declined' end)::public.part_reply
    where id = part_id and member_id = public.my_member_id() and public.is_member();
  if not found then
    raise exception 'That part is not yours' using errcode = '42501';
  end if;
end $$;

-- Access rules ---------------------------------------------------------

alter table public.members enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_permissions enable row level security;
alter table public.programmes enable row level security;
alter table public.programme_parts enable row level security;
alter table public.rsvps enable row level security;
alter table public.attendance enable row level security;
alter table public.finance_entries enable row level security;
alter table public.dues_rates enable row level security;
alter table public.site_links enable row level security;
alter table public.audit_log enable row level security;

-- Start from nothing, then grant only what each table needs.
revoke all on all tables in schema public from public, myf_visitor, myf_signed_in;
revoke all on all functions in schema public from public, myf_visitor, myf_signed_in;

grant select on public.programmes, public.site_links to myf_visitor, myf_signed_in;
grant select, insert, update on public.members to myf_signed_in;
grant select, insert, update, delete on public.user_roles, public.user_permissions,
  public.programme_parts, public.rsvps, public.attendance to myf_signed_in;
grant insert, update, delete on public.programmes, public.site_links to myf_signed_in;
grant select, insert on public.finance_entries to myf_signed_in;
grant update (void_reason) on public.finance_entries to myf_signed_in;
grant select, insert, update on public.dues_rates to myf_signed_in;
grant select on public.audit_log to myf_signed_in;

grant execute on function public.current_user_id(), public.my_role(), public.is_member(), public.is_executive(),
  public.is_admin(), public.is_super_admin(), public.can(public.permission),
  public.my_member_id(), public.public_stats(), public.birthdays_this_month()
  to myf_visitor, myf_signed_in;
grant execute on function
  public.request_to_join(text, text, text, int, int, boolean, boolean),
  public.approve_member(uuid, uuid), public.my_dues(int),
  public.finance_month(date), public.dues_paid(int),
  public.reply_to_part(uuid, boolean) to myf_signed_in;

create policy "own record or executive" on public.members for select to myf_signed_in
  using (user_id = (select public.current_user_id()) or (select public.is_executive()));
create policy "executives add people" on public.members for insert to myf_signed_in
  with check ((select public.is_executive()));
create policy "own details or executive" on public.members for update to myf_signed_in
  using (user_id = (select public.current_user_id()) or (select public.is_executive()))
  with check (user_id = (select public.current_user_id()) or (select public.is_executive()));

create policy "see own role" on public.user_roles for select to myf_signed_in
  using (user_id = (select public.current_user_id()) or (select public.is_admin()));
create policy "admins manage roles" on public.user_roles for all to myf_signed_in
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "see own permissions" on public.user_permissions for select to myf_signed_in
  using (user_id = (select public.current_user_id()) or (select public.is_admin()));
create policy "super admins grant" on public.user_permissions for all to myf_signed_in
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));

create policy "published programmes" on public.programmes for select to myf_visitor, myf_signed_in
  using (published or (select public.is_executive()));
create policy "executives manage programmes" on public.programmes for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));

create policy "own parts or executive" on public.programme_parts for select to myf_signed_in
  using ((member_id = (select public.my_member_id()) and (select public.is_member()))
    or (select public.is_executive()));
create policy "executives manage parts" on public.programme_parts for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));

create policy "own reply or executive" on public.rsvps for select to myf_signed_in
  using (member_id = (select public.my_member_id()) or (select public.is_executive()));
create policy "say you are coming" on public.rsvps for insert to myf_signed_in
  with check (member_id = (select public.my_member_id()) and (select public.is_member())
    and exists (select 1 from public.programmes p where p.id = programme_id and p.published));
create policy "change your mind" on public.rsvps for delete to myf_signed_in
  using (member_id = (select public.my_member_id()));

create policy "own attendance or executive" on public.attendance for select to myf_signed_in
  using (member_id = (select public.my_member_id()) or (select public.is_executive()));
create policy "executives record attendance" on public.attendance for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));

create policy "finance officers and own dues" on public.finance_entries for select to myf_signed_in
  using ((select public.can('fellowship_finances'))
    or (dues_member_id = (select public.my_member_id()) and (select public.is_member())));
create policy "finance officers record" on public.finance_entries for insert to myf_signed_in
  with check ((select public.can('fellowship_finances')));
create policy "finance officers void" on public.finance_entries for update to myf_signed_in
  using ((select public.can('fellowship_finances')))
  with check ((select public.can('fellowship_finances')));

create policy "members see the rate" on public.dues_rates for select to myf_signed_in
  using ((select public.is_member()));
create policy "finance officers set the rate" on public.dues_rates for all to myf_signed_in
  using ((select public.can('fellowship_finances')))
  with check ((select public.can('fellowship_finances')));

create policy "public links" on public.site_links for select to myf_visitor, myf_signed_in
  using (not members_only or (select public.is_member()));
create policy "admins manage links" on public.site_links for all to myf_signed_in
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- The log can hold finance rows, so those need the finance permission too.
create policy "super admins read the log" on public.audit_log for select to myf_signed_in
  using ((select public.is_super_admin()));
