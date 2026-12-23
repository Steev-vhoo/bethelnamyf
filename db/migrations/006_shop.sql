-- The shop. Anyone can order without an account. Orders are paid for on pickup,
-- or by mobile money sent to the fellowship's number and confirmed by hand.
--
-- Rules this file enforces:
--   * Stock can never go below zero, and the price paid is the price shown.
--   * Only a shop manager sees orders. Buyers see their own, by its private link.
--   * Sales totals and costs need the separate shop finances permission.
--   * Only a super admin changes where mobile money is sent.

create type public.pay_method as enum ('pickup', 'momo');
create type public.order_status as enum ('new', 'ready', 'collected', 'cancelled');

-- One row, always there.
create table public.shop_settings (
  only_one boolean primary key default true check (only_one),
  open boolean not null default true,
  pickup_note text not null default 'After church on Sundays, at Makaria Dadzie Hall' check (length(trim(pickup_note)) between 1 and 200),
  hold_days int not null default 14 check (hold_days between 1 and 90),
  momo_number text check (momo_number ~ '^[0-9 +]{9,20}$'),
  momo_name text check (length(trim(momo_name)) between 1 and 80),
  constraint momo_complete check ((momo_number is null) = (momo_name is null))
);
insert into public.shop_settings default values;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  about text check (length(about) <= 300),
  price_pesewas bigint not null check (price_pesewas between 1 and 100000000),
  picture_id uuid references public.pictures (id) on delete set null,
  position int not null default 0,
  listed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Sizes or colours. A product sold one way has a single option with no label.
create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  label text not null default '' check (length(label) <= 30),
  stock int not null check (stock between 0 and 100000),
  position int not null default 0,
  unique (product_id, label)
);

create sequence public.order_numbers start 1001;
create table public.orders (
  -- Doubles as the buyer's private link, so it is long and random.
  id uuid primary key,
  number int not null unique default nextval('public.order_numbers'),
  user_id uuid references public.auth_users (id) on delete set null,
  name text not null check (length(trim(name)) between 1 and 80),
  phone text not null check (length(phone) between 7 and 20),
  pay_by public.pay_method not null,
  status public.order_status not null default 'new',
  total_pesewas bigint not null default 0 check (total_pesewas >= 0),
  momo_ref text check (length(momo_ref) between 4 and 40),
  created_at timestamptz not null default now(),
  ready_at timestamptz,
  paid_at timestamptz,
  paid_to uuid references public.auth_users (id) on delete set null,
  collected_at timestamptz,
  cancelled_at timestamptz
);
create index on public.orders (status, created_at);
create index on public.orders (user_id);

-- Name and price are copied, so an old order never changes.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  option_id uuid references public.product_options (id) on delete set null,
  name text not null,
  label text not null,
  price_pesewas bigint not null,
  quantity int not null check (quantity between 1 and 20)
);
create index on public.order_items (order_id);
create index on public.order_items (option_id);

-- What the shop spends, and what it hands to the fellowship. Voided like
-- fellowship entries, never edited or deleted.
create table public.shop_costs (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  description text not null check (length(trim(description)) between 1 and 200),
  kind text not null check (kind in ('cost', 'transfer')),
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
create index on public.shop_costs (entry_date);
create trigger guard_finance_entry before insert or update or delete on public.shop_costs
  for each row execute function public.guard_finance_entry();

-- Orders --------------------------------------------------------------
-- Everything that moves stock takes this one lock, so two buyers cannot both
-- take the last shirt.
create function public.lock_shop() returns void
language sql set search_path = '' as $$ select pg_advisory_xact_lock(hashtext('bethel_shop')) $$;

create function public.put_back(which uuid) returns void
language sql set search_path = '' as $$
  update public.product_options o set stock = o.stock + i.quantity
  from (select option_id, sum(quantity)::int as quantity from public.order_items
    where order_id = which and option_id is not null group by option_id) i
  where o.id = i.option_id
$$;

-- Cancels unpaid orders nobody came for, so the stock goes back on sale. An
-- order whose buyer says they sent mobile money is left for the manager.
create function public.release_old_orders() returns void
language plpgsql security definer set search_path = '' as $$
declare late uuid; days int := (select hold_days from public.shop_settings);
begin
  if not exists (select 1 from public.orders where status in ('new', 'ready') and paid_at is null and momo_ref is null
      and greatest(created_at, ready_at) < now() - make_interval(days => days)) then return; end if;
  perform public.lock_shop();
  for late in update public.orders set status = 'cancelled', cancelled_at = now()
    where status in ('new', 'ready') and paid_at is null and momo_ref is null
      and greatest(created_at, ready_at) < now() - make_interval(days => days) returning id
  loop perform public.put_back(late); end loop;
end $$;

-- wanted is [{"option": "...", "quantity": 1}]. expected is the total the buyer
-- saw. Sending the same order twice makes one order.
create function public.place_order(order_id uuid, buyer text, buyer_phone text, pay public.pay_method, wanted jsonb, expected bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare total bigint; asked int; found int; s public.shop_settings;
begin
  perform public.lock_shop();
  if exists (select 1 from public.orders where id = order_id) then return; end if;
  perform public.release_old_orders();
  select * into s from public.shop_settings;
  if not s.open then raise exception 'The shop is closed' using errcode = 'MYF03'; end if;
  if pay = 'momo' and s.momo_number is null then raise exception 'No mobile money number' using errcode = '23514'; end if;
  if (select count(*) from public.orders where phone = trim(buyer_phone) and status in ('new', 'ready') and paid_at is null) >= 5 then
    raise exception 'Too many unpaid orders' using errcode = 'MYF04';
  end if;
  select count(distinct w.option), count(*) into asked, found from jsonb_to_recordset(wanted) as w(option uuid, quantity int);
  if asked = 0 or asked <> found or asked > 30 then raise exception 'Bad basket' using errcode = '23514'; end if;

  insert into public.orders (id, user_id, name, phone, pay_by)
    values (order_id, (select public.current_user_id()), trim(buyer), trim(buyer_phone), pay);
  insert into public.order_items (order_id, option_id, name, label, price_pesewas, quantity)
    select place_order.order_id, o.id, p.name, o.label, p.price_pesewas, w.quantity
    from jsonb_to_recordset(wanted) as w(option uuid, quantity int)
    join public.product_options o on o.id = w.option
    join public.products p on p.id = o.product_id and p.listed
    where o.stock >= w.quantity;
  get diagnostics found = row_count;
  if found <> asked then raise exception 'Not enough left' using errcode = 'MYF01'; end if;
  update public.product_options o set stock = o.stock - i.quantity
    from public.order_items i where i.order_id = place_order.order_id and i.option_id = o.id;
  select sum(i.price_pesewas * i.quantity) into total from public.order_items i where i.order_id = place_order.order_id;
  if total is distinct from expected then raise exception 'The price changed' using errcode = 'MYF02'; end if;
  update public.orders set total_pesewas = total where id = place_order.order_id;
end $$;

-- What the buyer's private link shows. No name or phone, in case it is passed on.
create function public.see_order(which uuid) returns table (
  number int, status public.order_status, pay_by public.pay_method, total_pesewas bigint, paid boolean, momo_ref text,
  created_at timestamptz, hold_until date, items json)
language sql stable security definer set search_path = '' as $$
  select o.number, o.status, o.pay_by, o.total_pesewas, o.paid_at is not null, o.momo_ref, o.created_at,
    (greatest(o.created_at, o.ready_at) + make_interval(days => s.hold_days))::date,
    (select json_agg(json_build_object('name', i.name, 'label', i.label, 'price_pesewas', i.price_pesewas, 'quantity', i.quantity) order by i.name, i.label)
      from public.order_items i where i.order_id = o.id)
  from public.orders o, public.shop_settings s where o.id = which
$$;

-- The buyer says they have sent the money. A manager still has to check it.
create function public.say_paid(which uuid, reference text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set momo_ref = trim(reference)
    where id = which and pay_by = 'momo' and paid_at is null and status in ('new', 'ready');
  if not found then raise exception 'Nothing to pay' using errcode = 'P0002'; end if;
end $$;

create function public.move_order(which uuid, step text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if not public.can('shop_manager') then raise exception 'Shop managers only' using errcode = '42501'; end if;
  perform public.lock_shop();
  select * into o from public.orders where id = which for update;
  if not found or o.status not in ('new', 'ready') then raise exception 'Already finished' using errcode = 'P0002'; end if;
  if step = 'ready' and o.status = 'new' then
    update public.orders set status = 'ready', ready_at = now() where id = which;
  elsif step = 'paid' and o.paid_at is null then
    update public.orders set paid_at = now(), paid_to = (select public.current_user_id()) where id = which;
  elsif step = 'unpaid' and o.paid_at is not null then
    update public.orders set paid_at = null, paid_to = null where id = which;
  elsif step = 'collected' and o.paid_at is not null then
    update public.orders set status = 'collected', collected_at = now() where id = which;
  elsif step = 'cancelled' then
    update public.orders set status = 'cancelled', cancelled_at = now() where id = which;
    perform public.put_back(which);
  else
    raise exception 'That step does not fit this order' using errcode = 'P0002';
  end if;
end $$;

-- Refunds count in the month the order was cancelled, so past months stay put.
create function public.shop_month(month_start date)
returns table (opening bigint, sales bigint, refunds bigint, costs bigint, transfers bigint)
language sql stable security definer set search_path = '' as $$
  with moves as (
    select paid_at::date as d, 'sale' as k, total_pesewas as amount from public.orders where paid_at is not null
    union all select cancelled_at::date, 'refund', total_pesewas from public.orders where paid_at is not null and status = 'cancelled'
    union all select entry_date, kind, amount_pesewas from public.shop_costs where voided_at is null
  )
  select
    coalesce(sum(case when k = 'sale' then amount else -amount end) filter (where d < month_start), 0)::bigint,
    coalesce(sum(amount) filter (where k = 'sale' and d >= month_start), 0)::bigint,
    coalesce(sum(amount) filter (where k = 'refund' and d >= month_start), 0)::bigint,
    coalesce(sum(amount) filter (where k = 'cost' and d >= month_start), 0)::bigint,
    coalesce(sum(amount) filter (where k = 'transfer' and d >= month_start), 0)::bigint
  from moves where d < (month_start + interval '1 month') and public.can('shop_finances')
$$;

create function public.shop_sellers(month_start date) returns table (name text, sold bigint, amount bigint)
language sql stable security definer set search_path = '' as $$
  select i.name, sum(i.quantity), sum(i.quantity * i.price_pesewas)::bigint
  from public.order_items i join public.orders o on o.id = i.order_id
  where o.paid_at >= month_start and o.paid_at < (month_start + interval '1 month') and o.status <> 'cancelled'
    and public.can('shop_finances')
  group by i.name order by 3 desc, 1
$$;

-- Access --------------------------------------------------------------

alter table public.shop_settings enable row level security;
alter table public.products enable row level security;
alter table public.product_options enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.shop_costs enable row level security;

grant select on public.shop_settings, public.products, public.product_options to myf_visitor, myf_signed_in;
grant update on public.shop_settings to myf_signed_in;
grant insert, update, delete on public.products, public.product_options to myf_signed_in;
grant select on public.orders, public.order_items to myf_signed_in;
grant select, insert, update (void_reason) on public.shop_costs to myf_signed_in;

create policy "everyone sees how to buy" on public.shop_settings for select to myf_visitor, myf_signed_in using (true);
create policy "super admins set up the shop" on public.shop_settings for update to myf_signed_in
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy "listed products" on public.products for select to myf_visitor, myf_signed_in
  using (listed or (select public.can('shop_manager')));
create policy "managers run products" on public.products for all to myf_signed_in
  using ((select public.can('shop_manager'))) with check ((select public.can('shop_manager')));
create policy "options of listed products" on public.product_options for select to myf_visitor, myf_signed_in
  using (exists (select 1 from public.products p where p.id = product_id));
create policy "managers run options" on public.product_options for all to myf_signed_in
  using ((select public.can('shop_manager'))) with check ((select public.can('shop_manager')));
create policy "own orders or manager" on public.orders for select to myf_signed_in
  using (user_id = (select public.current_user_id()) or (select public.can('shop_manager')));
create policy "items of orders you can see" on public.order_items for select to myf_signed_in
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy "shop finance officers read" on public.shop_costs for select to myf_signed_in
  using ((select public.can('shop_finances')));
create policy "shop finance officers record" on public.shop_costs for insert to myf_signed_in
  with check ((select public.can('shop_finances')));
create policy "shop finance officers void" on public.shop_costs for update to myf_signed_in
  using ((select public.can('shop_finances'))) with check ((select public.can('shop_finances')));

do $$ declare t text; begin
  foreach t in array array['shop_settings','products','product_options','orders','shop_costs'] loop
    execute format('create trigger audit after insert or update or delete on public.%I
      for each row execute function public.write_audit()', t);
  end loop;
end $$;

revoke all on function public.lock_shop(), public.put_back(uuid), public.release_old_orders(),
  public.place_order(uuid, text, text, public.pay_method, jsonb, bigint), public.see_order(uuid), public.say_paid(uuid, text),
  public.move_order(uuid, text), public.shop_month(date), public.shop_sellers(date) from public;
grant execute on function public.release_old_orders(), public.place_order(uuid, text, text, public.pay_method, jsonb, bigint),
  public.see_order(uuid), public.say_paid(uuid, text) to myf_visitor, myf_signed_in;
grant execute on function public.move_order(uuid, text), public.shop_month(date), public.shop_sellers(date) to myf_signed_in;
