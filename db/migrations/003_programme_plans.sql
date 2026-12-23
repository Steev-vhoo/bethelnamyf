-- The planning side of a programme: who leads it, notes, what is unsettled.
-- Kept apart from programmes, which visitors can read once published.
create table public.programme_plans (
  programme_id uuid primary key references public.programmes (id) on delete cascade,
  lead text check (length(lead) <= 120),
  goal text check (length(goal) <= 60),
  partner text check (length(partner) <= 120),
  nearby text check (length(nearby) <= 200),
  church_support boolean not null default false,
  to_confirm boolean not null default false,
  notes text check (length(notes) <= 1000)
);
alter table public.programme_plans enable row level security;
grant select, insert, update on public.programme_plans to myf_signed_in;
create policy "executives plan" on public.programme_plans for all to myf_signed_in
  using ((select public.is_executive())) with check ((select public.is_executive()));
create trigger audit after insert or update or delete on public.programme_plans
  for each row execute function public.write_audit();
