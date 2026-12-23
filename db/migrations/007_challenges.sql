-- Challenges: a reading for each day, or a quiz. Points also come from being at
-- programmes and doing a part in one. They never come from giving.

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 80),
  summary text check (length(summary) <= 300),
  kind text not null check (kind in ('reading', 'quiz')),
  starts_on date not null,
  ends_on date check (ends_on >= starts_on),
  published boolean not null default false,
  created_at timestamptz not null default now()
);

-- A day's reading, or a question with its choices.
create table public.challenge_steps (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  position int not null check (position between 1 and 400),
  title text not null check (length(trim(title)) between 1 and 200),
  choices text[] not null default '{}' check (cardinality(choices) = 0 or cardinality(choices) between 2 and 5),
  unique (challenge_id, position)
);

-- Kept apart, so the page cannot give an answer away.
create table public.challenge_answers (
  step_id uuid primary key references public.challenge_steps (id) on delete cascade,
  correct int not null check (correct between 1 and 5)
);

-- One per person per step. A step somebody has done cannot be removed.
create table public.challenge_marks (
  step_id uuid not null references public.challenge_steps (id) on delete restrict,
  member_id uuid not null references public.members (id) on delete cascade,
  choice int,
  done_at timestamptz not null default now(),
  primary key (step_id, member_id)
);
create index on public.challenge_marks (member_id);

-- A reading opens on its own day, and earlier days can be caught up.
create function public.do_step(which uuid, chosen int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  if not public.is_member() then raise exception 'Members only' using errcode = '42501'; end if;
  select x.position, x.choices, c.kind, c.starts_on, c.ends_on into s
    from public.challenge_steps x join public.challenges c on c.id = x.challenge_id where x.id = which and c.published;
  if not found or s.starts_on > current_date or s.ends_on < current_date
     or (s.kind = 'reading' and s.starts_on + s.position - 1 > current_date) then
    raise exception 'Not open' using errcode = 'P0002';
  end if;
  if s.kind = 'quiz' and (chosen is null or chosen not between 1 and cardinality(s.choices)) then
    raise exception 'Choose an answer' using errcode = '23514';
  end if;
  insert into public.challenge_marks (step_id, member_id, choice)
    values (which, public.my_member_id(), case when s.kind = 'quiz' then chosen end) on conflict do nothing;
end $$;

-- A member's own marks. The right answer appears only once they have answered.
create function public.my_marks() returns table (step_id uuid, choice int, correct int)
language sql stable security definer set search_path = '' as $$
  select m.step_id, m.choice, a.correct from public.challenge_marks m
  left join public.challenge_answers a on a.step_id = m.step_id
  where m.member_id = public.my_member_id() and public.is_member()
$$;

-- 5 for a reading, 5 for a right answer, 10 for being at a programme and
-- 10 for a part you accepted, once the day has come.
create function public.points_in(month_start date) returns table (member_id uuid, points bigint)
language sql stable security definer set search_path = '' as $$
  select e.member_id, sum(e.p) from (
    select m.member_id, 5 as p, m.done_at::date as d from public.challenge_marks m
      left join public.challenge_answers a on a.step_id = m.step_id
      where m.choice is null or m.choice = a.correct
    union all select t.member_id, 10, p.held_on from public.attendance t join public.programmes p on p.id = t.programme_id
    union all select t.member_id, 10, p.held_on from public.programme_parts t join public.programmes p on p.id = t.programme_id
      where t.reply = 'confirmed' and t.member_id is not null
  ) e where e.d >= month_start and e.d < (month_start + interval '1 month') and e.d <= current_date
  group by e.member_id
$$;

-- Teams only. Nobody's own points are shown to anyone else.
create function public.team_table(month_start date) returns table (team text, points bigint)
language sql stable security definer set search_path = '' as $$
  select trim(m.team), coalesce(sum(p.points), 0)::bigint from public.members m
  left join public.points_in(month_start) p on p.member_id = m.id
  where m.status = 'active' and trim(m.team) <> '' group by 1 order by 2 desc, 1
$$;
create function public.my_points(month_start date) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce((select points from public.points_in(month_start) where member_id = public.my_member_id()), 0)
$$;
-- How many people have joined in, for executives.
create function public.challenge_counts() returns table (step_id uuid, done bigint, correct bigint)
language sql stable security definer set search_path = '' as $$
  select m.step_id, count(*), count(*) filter (where m.choice = a.correct) from public.challenge_marks m
  left join public.challenge_answers a on a.step_id = m.step_id
  where public.is_executive() group by m.step_id
$$;

-- An executive sets a quiz question with its answer in one go.
create function public.add_question(challenge uuid, question text, options text[], answer int) returns void
language plpgsql security invoker set search_path = '' as $$
declare sid uuid := gen_random_uuid();
begin
  if answer is null or answer not between 1 and cardinality(options) then raise exception 'Choose the right answer' using errcode = '23514'; end if;
  insert into public.challenge_steps (id, challenge_id, position, title, choices)
    values (sid, challenge, (select coalesce(max(position), 0) + 1 from public.challenge_steps where challenge_id = challenge), question, options);
  insert into public.challenge_answers values (sid, answer);
end $$;

alter table public.challenges enable row level security;
alter table public.challenge_steps enable row level security;
alter table public.challenge_answers enable row level security;
alter table public.challenge_marks enable row level security;
grant select on public.challenges, public.challenge_steps to myf_visitor, myf_signed_in;
grant insert, update, delete on public.challenges, public.challenge_steps, public.challenge_answers to myf_signed_in;
grant select on public.challenge_answers to myf_signed_in;

create policy "published challenges" on public.challenges for select to myf_visitor, myf_signed_in
  using (published or (select public.is_executive()));
create policy "executives run challenges" on public.challenges for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));
create policy "steps of challenges you can see" on public.challenge_steps for select to myf_visitor, myf_signed_in
  using (exists (select 1 from public.challenges c where c.id = challenge_id));
create policy "executives run steps" on public.challenge_steps for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));
create policy "executives know the answers" on public.challenge_answers for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));

do $$ declare t text; begin
  foreach t in array array['challenges','challenge_steps','challenge_answers'] loop
    execute format('create trigger audit after insert or update or delete on public.%I
      for each row execute function public.write_audit()', t);
  end loop;
end $$;

revoke all on function public.do_step(uuid, int), public.my_marks(), public.points_in(date), public.team_table(date),
  public.my_points(date), public.challenge_counts(), public.add_question(uuid, text, text[], int) from public;
grant execute on function public.team_table(date) to myf_visitor, myf_signed_in;
grant execute on function public.do_step(uuid, int), public.my_marks(), public.my_points(date), public.challenge_counts(),
  public.add_question(uuid, text, text[], int) to myf_signed_in;

-- Two drafts to start from. Nobody sees them until an executive publishes them.
with c as (
  insert into public.challenges (title, summary, kind, starts_on)
  values ('Read Mark in 16 days', 'One chapter a day. Read it with a friend and talk about it.', 'reading', '2027-01-10') returning id)
insert into public.challenge_steps (challenge_id, position, title) select c.id, n, 'Mark ' || n from c, generate_series(1, 16) n;

with c as (
  insert into public.challenges (title, summary, kind, starts_on)
  values ('How well do you know Mark?', 'Five questions from the Gospel of Mark.', 'quiz', '2027-01-26') returning id
), q (n, title, choices, correct) as (values
  (1, 'Who baptised Jesus in the River Jordan?', array['Peter', 'John the Baptist', 'Andrew'], 2),
  (2, 'How many loaves did the disciples have before Jesus fed the five thousand?', array['Five', 'Seven', 'Twelve'], 1),
  (3, 'Which blind man called out to Jesus near Jericho?', array['Nicodemus', 'Zacchaeus', 'Bartimaeus'], 3),
  (4, 'What did the poor widow put into the temple treasury?', array['Two small coins', 'A jar of oil', 'A gold ring'], 1),
  (5, 'Who was made to carry the cross of Jesus?', array['Joseph of Arimathea', 'Simon of Cyrene', 'Barabbas'], 2)
), s as (
  insert into public.challenge_steps (challenge_id, position, title, choices) select c.id, n, title, choices from c, q returning id, position)
insert into public.challenge_answers select s.id, q.correct from s join q on q.n = s.position;
