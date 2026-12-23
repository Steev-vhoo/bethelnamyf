-- A challenge can be taken alone, as a team, or whichever the member prefers.
-- A team shares one set of answers, and its points go to the team.

alter table public.challenges add column mode text not null default 'either' check (mode in ('solo', 'team', 'either'));

-- What a member chose, when they could choose. It cannot be changed, because
-- somebody who has seen the team's answers could then score alone.
create table public.challenge_entries (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  as_team boolean not null,
  created_at timestamptz not null default now(),
  primary key (challenge_id, member_id)
);
create index on public.challenge_entries (member_id);
insert into public.challenge_entries (challenge_id, member_id, as_team)
  select distinct s.challenge_id, m.member_id, false from public.challenge_marks m join public.challenge_steps s on s.id = m.step_id;

create table public.challenge_team_marks (
  step_id uuid not null references public.challenge_steps (id) on delete restrict,
  team text not null,
  choice int,
  done_by uuid references public.members (id) on delete set null,
  done_at timestamptz not null default now(),
  primary key (step_id, team)
);

create function public.my_team() returns text
language sql stable security definer set search_path = '' as $$
  select nullif(trim(team), '') from public.members where id = public.my_member_id() and public.is_member()
$$;

create function public.enter_challenge(which uuid, with_team boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'Members only' using errcode = '42501'; end if;
  if with_team is null or not exists (select 1 from public.challenges where id = which and published and mode = 'either'
      and starts_on <= current_date and (ends_on is null or ends_on >= current_date)) then
    raise exception 'Not open' using errcode = 'P0002';
  end if;
  if with_team and public.my_team() is null then raise exception 'Not in a team' using errcode = 'MYF05'; end if;
  insert into public.challenge_entries values (which, public.my_member_id(), with_team) on conflict do nothing;
end $$;

-- True for with the team, false for alone, null when they have not chosen yet.
create function public.takes_as_team(which uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case c.mode when 'solo' then false when 'team' then true
    else (select e.as_team from public.challenge_entries e where e.challenge_id = c.id and e.member_id = public.my_member_id()) end
  from public.challenges c where c.id = which
$$;

create or replace function public.do_step(which uuid, chosen int default null) returns void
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
end $$;

-- The member's own marks, or their team's where they take part as a team.
create or replace function public.my_marks() returns table (step_id uuid, choice int, correct int)
language sql stable security definer set search_path = '' as $$
  select m.step_id, m.choice, a.correct from (
    select x.step_id, x.choice from public.challenge_marks x where x.member_id = public.my_member_id()
    union all
    select x.step_id, x.choice from public.challenge_team_marks x join public.challenge_steps s on s.id = x.step_id
      where x.team = public.my_team() and public.takes_as_team(s.challenge_id)
  ) m left join public.challenge_answers a on a.step_id = m.step_id
  where public.is_member()
$$;

-- 20 for each reading or right answer a team does together.
create or replace function public.team_table(month_start date) returns table (team text, points bigint)
language sql stable security definer set search_path = '' as $$
  with teams as (
    select trim(m.team) as team, coalesce(sum(p.points), 0) as points from public.members m
    left join public.points_in(month_start) p on p.member_id = m.id
    where m.status = 'active' and trim(m.team) <> '' group by 1
  ), together as (
    select t.team, sum(20) as points from public.challenge_team_marks t
    left join public.challenge_answers a on a.step_id = t.step_id
    where t.done_at::date >= month_start and t.done_at::date < (month_start + interval '1 month') and (t.choice is null or t.choice = a.correct)
    group by 1
  )
  select x.team, (x.points + coalesce(g.points, 0))::bigint from teams x left join together g on g.team = x.team order by 2 desc, 1
$$;

drop function public.challenge_counts();
create function public.challenge_counts() returns table (step_id uuid, done bigint, teams bigint, correct bigint)
language sql stable security definer set search_path = '' as $$
  select m.step_id, count(*) filter (where not m.together), count(*) filter (where m.together), count(*) filter (where m.choice = a.correct) from (
    select x.step_id, x.choice, false as together from public.challenge_marks x
    union all select x.step_id, x.choice, true from public.challenge_team_marks x
  ) m left join public.challenge_answers a on a.step_id = m.step_id
  where public.is_executive() group by m.step_id
$$;

-- Once people have started, how they take part stays as it was.
create function public.guard_challenge_mode() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.challenge_entries where challenge_id = new.id)
     or exists (select 1 from public.challenge_marks m join public.challenge_steps s on s.id = m.step_id where s.challenge_id = new.id)
     or exists (select 1 from public.challenge_team_marks m join public.challenge_steps s on s.id = m.step_id where s.challenge_id = new.id) then
    raise exception 'People have already started' using errcode = 'MYF06';
  end if;
  return new;
end $$;
create trigger guard_challenge_mode before update on public.challenges
  for each row when (new.mode <> old.mode) execute function public.guard_challenge_mode();

alter table public.challenge_entries enable row level security;
alter table public.challenge_team_marks enable row level security;
grant select on public.challenge_entries to myf_signed_in;
create policy "own choice" on public.challenge_entries for select to myf_signed_in
  using (member_id = (select public.my_member_id()));

revoke all on function public.my_team(), public.enter_challenge(uuid, boolean), public.takes_as_team(uuid),
  public.challenge_counts(), public.guard_challenge_mode() from public;
grant execute on function public.enter_challenge(uuid, boolean), public.challenge_counts() to myf_signed_in;
