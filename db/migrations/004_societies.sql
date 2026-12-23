-- The public pages of each society: about, theme, executives and photos.
-- Bethel is the first. Members, programmes and finances are still Bethel's own.

create table public.societies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null check (length(trim(name)) between 1 and 80),
  circuit text check (length(circuit) <= 80),
  about text check (length(about) <= 1200),
  meets text check (length(meets) <= 160),
  theme_year int check (theme_year between 2000 and 2100),
  theme text check (length(theme) <= 160),
  scripture text check (length(scripture) <= 300),
  hymn text check (length(hymn) <= 120),
  listed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Kept small by the website before upload. Adding one makes it public.
create table public.pictures (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id) on delete cascade,
  data bytea not null check (octet_length(data) between 100 and 1000000 and substring(data from 1 for 3) = '\xffd8ff'),
  alt text not null check (length(trim(alt)) between 1 and 160),
  in_album boolean not null default true,
  uploaded_by uuid default public.current_user_id() references public.auth_users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.pictures (society_id);

create table public.officers (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  post text not null check (length(trim(post)) between 1 and 60),
  picture_id uuid references public.pictures (id) on delete set null,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.officers (society_id);

alter table public.programmes add picture_id uuid references public.pictures (id) on delete set null;

-- Executives write their page. Only a super admin adds or lists a society.
create function public.guard_society() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select public.current_user_id()) is not null and not public.is_super_admin()
     and (tg_op = 'INSERT' or new.listed <> old.listed or new.slug <> old.slug) then
    raise exception 'Only a super admin adds or lists a society' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_society before insert or update on public.societies
  for each row execute function public.guard_society();
revoke all on function public.guard_society() from public;

alter table public.societies enable row level security;
alter table public.pictures enable row level security;
alter table public.officers enable row level security;
grant select on public.societies, public.pictures, public.officers to myf_visitor, myf_signed_in;
grant insert, update on public.societies to myf_signed_in;
grant insert, delete on public.pictures to myf_signed_in;
grant insert, update, delete on public.officers to myf_signed_in;

create policy "listed societies" on public.societies for select to myf_visitor, myf_signed_in
  using (listed or (select public.is_executive()));
create policy "executives write pages" on public.societies for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));
-- The inner query follows the rule above, so an unlisted society stays hidden.
create policy "listed pictures" on public.pictures for select to myf_visitor, myf_signed_in
  using (exists (select 1 from public.societies s where s.id = society_id));
create policy "executives manage pictures" on public.pictures for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));
create policy "listed officers" on public.officers for select to myf_visitor, myf_signed_in
  using (exists (select 1 from public.societies s where s.id = society_id));
create policy "executives manage officers" on public.officers for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));

create trigger audit after insert or update or delete on public.societies
  for each row execute function public.write_audit();
create trigger audit after insert or update or delete on public.officers
  for each row execute function public.write_audit();

-- The log keeps who added or removed a picture, never the picture itself.
create function public.write_picture_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.pictures := coalesce(new, old); about jsonb;
begin
  about := jsonb_build_object('id', p.id, 'society_id', p.society_id, 'alt', p.alt);
  insert into public.audit_log (actor, action, table_name, old_row, new_row)
  values ((select public.current_user_id()), tg_op, tg_table_name,
    case when tg_op = 'DELETE' then about end, case when tg_op <> 'DELETE' then about end);
  return null;
end $$;
revoke all on function public.write_picture_audit() from public;
create trigger audit after insert or delete on public.pictures
  for each row execute function public.write_picture_audit();

insert into public.societies (slug, name, circuit, about, meets, theme_year, hymn, listed) values
  ('bethel', 'Bethel Society', 'New Aplaku Circuit',
   'We are the Methodist Youth Fellowship of Bethel Society. We study the Bible, pray, serve and have fun together, and we would love you to join us.',
   'Most Sundays, 5:00 PM, Makaria Dadzie Hall', 2027, 'MHB 305', true);
