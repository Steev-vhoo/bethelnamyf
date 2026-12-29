-- What members sell, run and do, for the shop page. An executive checks each
-- one before the public sees it. Buyers deal with the member directly.
create table public.listings (
  id uuid primary key,
  member_id uuid not null references public.members (id) on delete cascade,
  kind text not null check (kind in ('item', 'business', 'service')),
  name text not null check (length(trim(name)) between 1 and 80),
  about text not null check (length(trim(about)) between 1 and 1000),
  price text check (length(price) <= 60),
  place text check (length(place) <= 120),
  phone text not null check (phone ~ '^\+?[0-9][0-9 ]{8,18}$'),
  picture_id uuid references public.pictures (id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting', 'shown', 'back')),
  paused boolean not null default false,
  version int not null default 1,
  note text check (length(note) <= 300),
  reviewed_by uuid references public.auth_users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.listings (member_id);
alter table public.listings enable row level security;
grant select, delete on public.listings to myf_signed_in;
create policy "own listings or executive" on public.listings for select to myf_signed_in
  using (member_id = (select public.my_member_id()) or (select public.is_executive()));
create policy "remove own listings or executive" on public.listings for delete to myf_signed_in
  using (member_id = (select public.my_member_id()) or (select public.is_executive()));
create trigger audit after insert or update or delete on public.listings
  for each row execute function public.write_audit();

create function public.drop_listing_picture() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.pictures where id = old.picture_id and not in_album;
  return null;
end $$;
create trigger drop_picture after delete on public.listings
  for each row execute function public.drop_listing_picture();

-- Adds a listing, or changes one of your own. Either way it is checked again.
create function public.save_listing(which uuid, what_kind text, what_name text, what_about text, what_price text, where_at text, call text, photo bytea, no_photo boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.my_member_id(); l public.listings; pic uuid;
begin
  if me is null or not public.is_member() then raise exception 'Members only' using errcode = '42501'; end if;
  perform 1 from public.members where id = me for update; -- so two at once cannot pass the limit
  select * into l from public.listings where id = which for update;
  if found and l.member_id <> me then raise exception 'Not yours' using errcode = '42501'; end if;
  if l.id is null and (select count(*) from public.listings where member_id = me) >= 10 then raise exception 'Enough listings' using errcode = 'MYF09'; end if;
  if photo is not null then
    insert into public.pictures (society_id, data, alt, in_album)
      select s.id, photo, what_name, false from public.societies s where s.listed order by s.created_at limit 1 returning id into pic;
  elsif not no_photo then pic := l.picture_id; end if;
  if l.id is null then
    insert into public.listings (id, member_id, kind, name, about, price, place, phone, picture_id)
      values (which, me, what_kind, what_name, what_about, what_price, where_at, call, pic);
  else
    update public.listings set kind = what_kind, name = what_name, about = what_about, price = what_price, place = where_at, phone = call,
      picture_id = pic, status = 'waiting', version = version + 1, note = null, reviewed_by = null where id = which;
    if l.picture_id is distinct from pic then delete from public.pictures where id = l.picture_id and not in_album; end if;
  end if;
end $$;

create function public.pause_listing(which uuid, off boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.listings set paused = off where id = which and member_id = public.my_member_id() and public.is_member();
  if not found then raise exception 'Not found' using errcode = 'P0002'; end if;
end $$;

-- Only what the executive read is approved: a change made meanwhile has a new version.
-- One that is on the site can still be sent back.
create function public.review_listing(which uuid, seen int, approve boolean, why text) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.listings;
begin
  if not public.is_executive() then raise exception 'Executives only' using errcode = '42501'; end if;
  select * into l from public.listings where id = which for update;
  if not found or l.version is distinct from seen or l.status = 'back' or (approve and l.status <> 'waiting') then raise exception 'Changed' using errcode = 'P0002'; end if;
  if approve and l.member_id = public.my_member_id() then raise exception 'Your own' using errcode = 'MYF10'; end if;
  if not approve and coalesce(trim(why), '') = '' then raise exception 'Say why' using errcode = '23514'; end if;
  update public.listings set status = case when approve then 'shown' else 'back' end, note = case when approve then null else trim(why) end,
    reviewed_by = public.current_user_id() where id = which;
end $$;

-- What anyone can see. Only members who are still with us, and only what they agreed to show.
create function public.shop_listings() returns table (id uuid, kind text, name text, about text, price text, place text, phone text, picture_id uuid, seller text)
language sql stable security definer set search_path = '' as $$
  select l.id, l.kind, l.name, l.about, l.price, l.place, l.phone, l.picture_id, m.first_name || ' ' || m.last_name
  from public.listings l join public.members m on m.id = l.member_id
  where l.status = 'shown' and not l.paused and m.status in ('active', 'away') order by l.created_at desc
$$;

revoke all on function public.drop_listing_picture(), public.save_listing(uuid, text, text, text, text, text, text, bytea, boolean),
  public.pause_listing(uuid, boolean), public.review_listing(uuid, int, boolean, text), public.shop_listings() from public;
grant execute on function public.shop_listings() to myf_visitor, myf_signed_in;
grant execute on function public.save_listing(uuid, text, text, text, text, text, text, bytea, boolean),
  public.pause_listing(uuid, boolean), public.review_listing(uuid, int, boolean, text) to myf_signed_in;
