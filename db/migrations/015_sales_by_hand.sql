-- Emails about shop listings: to executives when one is waiting, and to its
-- owner once it is checked. Each person can turn theirs off.
alter table public.members add column listing_emails boolean not null default true;

-- Sales made in person, written down by hand: for one day, usually a Sunday, or
-- for a whole week. Voided like other money entries, never edited or deleted.
create table public.shop_sales (
  id uuid primary key,
  entry_date date not null,
  covers text not null check (covers in ('day', 'week')),
  note text check (length(note) <= 200),
  amount_pesewas bigint not null check (amount_pesewas between 1 and 100000000000),
  recorded_by uuid not null default public.current_user_id() references public.auth_users (id) on delete restrict,
  recorded_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.auth_users (id) on delete restrict,
  void_reason text,
  constraint void_complete check (
    (voided_at is null and voided_by is null and void_reason is null)
    or (voided_at is not null and voided_by is not null and length(trim(void_reason)) > 0)
  )
);
create index on public.shop_sales (entry_date);
create trigger guard_finance_entry before insert or update or delete on public.shop_sales
  for each row execute function public.guard_finance_entry();
create trigger audit after insert or update or delete on public.shop_sales
  for each row execute function public.write_audit();

-- Name and price are copied, as for orders. taken is how many came off the
-- stock, which is fewer than were sold if the stock had not been kept up.
create table public.shop_sale_items (
  sale_id uuid not null references public.shop_sales (id) on delete restrict,
  option_id uuid references public.product_options (id) on delete set null,
  name text not null,
  label text not null,
  price_pesewas bigint not null,
  quantity int not null check (quantity between 1 and 9999),
  taken int not null check (taken between 0 and quantity)
);
create index on public.shop_sale_items (sale_id);
create index on public.shop_sale_items (option_id);

alter table public.shop_sales enable row level security;
alter table public.shop_sale_items enable row level security;
grant select on public.shop_sales, public.shop_sale_items to myf_signed_in;
create policy "shop managers and finance officers read" on public.shop_sales for select to myf_signed_in
  using ((select public.can('shop_manager')) or (select public.can('shop_finances')));
create policy "shop managers and finance officers read items" on public.shop_sale_items for select to myf_signed_in
  using ((select public.can('shop_manager')) or (select public.can('shop_finances')));

-- sold is [{"option": "...", "quantity": 1}] and may be empty. collected is the
-- money counted; leave it out to use the prices. Sending it twice makes one record.
create function public.record_sales(which uuid, sold_on date, how_long text, what_note text, collected bigint, sold jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare asked int; found_n int; total bigint;
begin
  if not (public.can('shop_manager') or public.can('shop_finances')) then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform public.lock_shop();
  if exists (select 1 from public.shop_sales where id = which) then return; end if;
  if sold_on > current_date then raise exception 'In the future' using errcode = '23514'; end if;
  select count(distinct w.option), count(*) into asked, found_n from jsonb_to_recordset(sold) as w(option uuid, quantity int);
  if asked <> found_n then raise exception 'Listed twice' using errcode = '23514'; end if;
  select sum(p.price_pesewas * w.quantity), count(*) into total, found_n
    from jsonb_to_recordset(sold) as w(option uuid, quantity int)
    join public.product_options o on o.id = w.option join public.products p on p.id = o.product_id;
  if asked <> found_n then raise exception 'Gone' using errcode = 'P0002'; end if;
  insert into public.shop_sales (id, entry_date, covers, note, amount_pesewas) values (which, sold_on, how_long, what_note, coalesce(collected, total));
  insert into public.shop_sale_items (sale_id, option_id, name, label, price_pesewas, quantity, taken)
    select which, o.id, p.name, o.label, p.price_pesewas, w.quantity, least(o.stock, w.quantity)
    from jsonb_to_recordset(sold) as w(option uuid, quantity int)
    join public.product_options o on o.id = w.option join public.products p on p.id = o.product_id;
  update public.product_options o set stock = o.stock - i.taken
    from public.shop_sale_items i where i.sale_id = which and i.option_id = o.id;
end $$;

-- By a shop finance officer, or the manager who wrote it. The stock goes back.
create function public.void_sales(which uuid, why text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_shop();
  update public.shop_sales set void_reason = trim(why) where id = which and voided_at is null
    and (public.can('shop_finances') or (public.can('shop_manager') and recorded_by = public.current_user_id()));
  if not found then raise exception 'Not found' using errcode = 'P0002'; end if;
  update public.product_options o set stock = o.stock + i.taken
    from public.shop_sale_items i where i.sale_id = which and i.option_id = o.id;
end $$;

-- Money that came in some other way, such as what the shop already had.
alter table public.shop_costs drop constraint shop_costs_kind_check;
alter table public.shop_costs add constraint shop_costs_kind_check check (kind in ('cost', 'transfer', 'income'));

drop function public.shop_month(date);
create function public.shop_month(month_start date)
returns table (opening bigint, sales bigint, refunds bigint, costs bigint, transfers bigint, other bigint)
language sql stable security definer set search_path = '' as $$
  with moves as (
    select paid_at::date as d, 'sale' as k, total_pesewas as amount from public.orders where paid_at is not null
    union all select cancelled_at::date, 'refund', total_pesewas from public.orders where paid_at is not null and status = 'cancelled'
    union all select entry_date, 'sale', amount_pesewas from public.shop_sales where voided_at is null
    union all select entry_date, kind, amount_pesewas from public.shop_costs where voided_at is null
  )
  select
    coalesce(sum(case when k in ('sale', 'income') then amount else -amount end) filter (where d < month_start), 0)::bigint,
    coalesce(sum(amount) filter (where k = 'sale' and d >= month_start), 0)::bigint,
    coalesce(sum(amount) filter (where k = 'refund' and d >= month_start), 0)::bigint,
    coalesce(sum(amount) filter (where k = 'cost' and d >= month_start), 0)::bigint,
    coalesce(sum(amount) filter (where k = 'transfer' and d >= month_start), 0)::bigint,
    coalesce(sum(amount) filter (where k = 'income' and d >= month_start), 0)::bigint
  from moves where d < (month_start + interval '1 month') and public.can('shop_finances')
$$;

create or replace function public.shop_sellers(month_start date) returns table (name text, sold bigint, amount bigint)
language sql stable security definer set search_path = '' as $$
  select x.name, sum(x.quantity), sum(x.quantity * x.price_pesewas)::bigint from (
    select i.name, i.quantity, i.price_pesewas
      from public.order_items i join public.orders o on o.id = i.order_id
      where o.paid_at >= month_start and o.paid_at < (month_start + interval '1 month') and o.status <> 'cancelled'
    union all select i.name, i.quantity, i.price_pesewas
      from public.shop_sale_items i join public.shop_sales s on s.id = i.sale_id
      where s.entry_date >= month_start and s.entry_date < (month_start + interval '1 month') and s.voided_at is null
  ) x where public.can('shop_finances')
  group by x.name order by 3 desc, 1
$$;

revoke all on function public.record_sales(uuid, date, text, text, bigint, jsonb), public.void_sales(uuid, text), public.shop_month(date) from public;
grant execute on function public.record_sales(uuid, date, text, text, bigint, jsonb), public.void_sales(uuid, text), public.shop_month(date) to myf_signed_in;
