-- For each day's reading a member writes what they learned, and an executive or
-- admin reviews it. Points count once it is approved. In a team, every teammate
-- writes their own, and the first one approved earns the team's points once.

create table public.challenge_learnings (
  step_id uuid not null references public.challenge_steps (id) on delete restrict,
  member_id uuid not null references public.members (id) on delete cascade,
  body text not null check (length(trim(body)) between 20 and 2000),
  written_at timestamptz not null default now(),
  -- 'again' is sent back, with a note saying what to add.
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'again')),
  note text check (length(note) <= 300),
  reviewed_by uuid references public.auth_users (id) on delete set null,
  reviewed_at timestamptz,
  check (status <> 'again' or length(trim(note)) > 0),
  primary key (step_id, member_id)
);
create index on public.challenge_learnings (member_id);

alter table public.challenge_learnings enable row level security;
grant select on public.challenge_learnings to myf_signed_in;
create policy "own learnings, and executives read all" on public.challenge_learnings for select to myf_signed_in
  using (member_id = (select public.my_member_id()) or (select public.is_executive()));

drop function public.do_step(uuid, int);
create function public.do_step(which uuid, chosen int default null, learned text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare s record; with_team boolean;
begin
  if not public.is_member() then raise exception 'Members only' using errcode = '42501'; end if;
  select x.position, x.choices, c.id, c.kind, c.starts_on, c.ends_on into s
    from public.challenge_steps x join public.challenges c on c.id = x.challenge_id where x.id = which and c.published;
  if not found or s.starts_on > current_date or s.ends_on < current_date
     or (s.kind = 'reading' and s.starts_on + s.position - 1 > current_date) then
    raise exception 'Not open' using errcode = 'P0002';
  end if;
  if s.kind = 'quiz' and (chosen is null or chosen not between 1 and cardinality(s.choices)) then
    raise exception 'Choose an answer' using errcode = '23514';
  end if;
  learned := regexp_replace(learned, '^\s+|\s+$', '', 'g');
  if s.kind = 'reading' and (learned is null or length(learned) not between 20 and 2000) then
    raise exception 'Write what you learned' using errcode = 'MYF07';
  end if;
  if s.kind <> 'quiz' then chosen := null; end if;
  with_team := public.takes_as_team(s.id);
  if with_team is null then raise exception 'Choose how to take part first' using errcode = '23514'; end if;
  if with_team then
    if public.my_team() is null then raise exception 'Not in a team' using errcode = 'MYF05'; end if;
    insert into public.challenge_team_marks (step_id, team, choice, done_by)
      values (which, public.my_team(), chosen, public.my_member_id()) on conflict do nothing;
  else
    insert into public.challenge_marks (step_id, member_id, choice) values (which, public.my_member_id(), chosen) on conflict do nothing;
  end if;
  if s.kind = 'reading' then
    insert into public.challenge_learnings (step_id, member_id, body) values (which, public.my_member_id(), learned)
      on conflict (step_id, member_id) do update
      set body = excluded.body, status = 'waiting', written_at = now() where challenge_learnings.status <> 'approved';
  end if;
end $$;
revoke all on function public.do_step(uuid, int, text) from public;
grant execute on function public.do_step(uuid, int, text) to myf_signed_in;

-- Approve it, or send it back with a note. Nobody reviews their own. The words
-- the reviewer saw are sent along, so a change made meanwhile is not approved unread.
create function public.review_learning(which uuid, who uuid, approve boolean, seen text, why text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_executive() then raise exception 'Executives only' using errcode = '42501'; end if;
  if who = public.my_member_id() then raise exception 'Not your own' using errcode = 'MYF08'; end if;
  if approve is null or (not approve and coalesce(length(trim(why)), 0) = 0) then raise exception 'Say what to add' using errcode = '23514'; end if;
  update public.challenge_learnings set status = case when approve then 'approved' else 'again' end,
      note = case when approve then null else trim(why) end, reviewed_by = public.current_user_id(), reviewed_at = now()
    where step_id = which and member_id = who and status = 'waiting' and md5(body) = seen;
  if not found then raise exception 'Changed since' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.review_learning(uuid, uuid, boolean, text, text) from public;
grant execute on function public.review_learning(uuid, uuid, boolean, text, text) to myf_signed_in;

-- A reading counts in the month it was done, once its words are approved.
create or replace function public.points_in(month_start date) returns table (member_id uuid, points bigint)
language sql stable security definer set search_path = '' as $$
  select e.member_id, sum(e.p) from (
    select m.member_id, 5 as p, m.done_at::date as d from public.challenge_marks m
      left join public.challenge_answers a on a.step_id = m.step_id
      where m.choice = a.correct or (m.choice is null and exists (select 1 from public.challenge_learnings l
        where l.step_id = m.step_id and l.member_id = m.member_id and l.status = 'approved'))
    union all select t.member_id, 10, p.held_on from public.attendance t join public.programmes p on p.id = t.programme_id
    union all select t.member_id, 10, p.held_on from public.programme_parts t join public.programmes p on p.id = t.programme_id
      where t.reply = 'confirmed' and t.member_id is not null
  ) e where e.d >= month_start and e.d < (month_start + interval '1 month') and e.d <= current_date
  group by e.member_id
$$;

create or replace function public.team_table(month_start date) returns table (team text, points bigint)
language sql stable security definer set search_path = '' as $$
  with teams as (
    select trim(m.team) as team, coalesce(sum(p.points), 0) as points from public.members m
    left join public.points_in(month_start) p on p.member_id = m.id
    where m.status = 'active' and trim(m.team) <> '' group by 1
  ), together as (
    select t.team, sum(20) as points from public.challenge_team_marks t
    left join public.challenge_answers a on a.step_id = t.step_id
    where t.done_at::date >= month_start and t.done_at::date < (month_start + interval '1 month')
      and (t.choice = a.correct or (t.choice is null and exists (select 1 from public.challenge_learnings l
        join public.members m on m.id = l.member_id where l.step_id = t.step_id and trim(m.team) = t.team and l.status = 'approved')))
    group by 1
  )
  select x.team, (x.points + coalesce(g.points, 0))::bigint from teams x left join together g on g.team = x.team order by 2 desc, 1
$$;
