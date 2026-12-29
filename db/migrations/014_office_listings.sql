-- Executives can add or change a listing for a member who asked them to.
-- It goes straight to the shop page, unless it is the executive's own.
create function public.office_save_listing(which uuid, owner uuid, seen int, what_kind text, what_name text, what_about text, what_price text, where_at text, call text, photo bytea, no_photo boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.listings; pic uuid; own boolean;
begin
  if not public.is_executive() then raise exception 'Executives only' using errcode = '42501'; end if;
  if seen is null then
    perform 1 from public.members where id = owner and status in ('active', 'away') for update;
    if not found then raise exception 'No such member' using errcode = 'P0002'; end if;
    if (select count(*) from public.listings where member_id = owner) >= 10 then raise exception 'Enough listings' using errcode = 'MYF11'; end if;
  else
    -- Only over the version they were looking at, so a member's newer words are never lost.
    select * into l from public.listings where id = which for update;
    if not found or l.version <> seen then raise exception 'Changed' using errcode = 'P0002'; end if;
    owner := l.member_id;
  end if;
  own := owner is not distinct from public.my_member_id();
  if photo is not null then
    insert into public.pictures (society_id, data, alt, in_album)
      select s.id, photo, what_name, false from public.societies s where s.listed order by s.created_at limit 1 returning id into pic;
  elsif not no_photo then pic := l.picture_id; end if;
  if seen is null then
    insert into public.listings (id, member_id, kind, name, about, price, place, phone, picture_id, status, reviewed_by)
      values (which, owner, what_kind, what_name, what_about, what_price, where_at, call, pic,
        case when own then 'waiting' else 'shown' end, case when own then null else public.current_user_id() end);
  else
    update public.listings set kind = what_kind, name = what_name, about = what_about, price = what_price, place = where_at, phone = call,
      picture_id = pic, status = case when own then 'waiting' else 'shown' end, version = version + 1, note = null,
      reviewed_by = case when own then null else public.current_user_id() end where id = which;
    if l.picture_id is distinct from pic then delete from public.pictures where id = l.picture_id and not in_album; end if;
  end if;
end $$;
revoke all on function public.office_save_listing(uuid, uuid, int, text, text, text, text, text, text, bytea, boolean) from public;
grant execute on function public.office_save_listing(uuid, uuid, int, text, text, text, text, text, text, bytea, boolean) to myf_signed_in;
