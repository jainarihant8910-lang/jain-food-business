-- Jain Tiffin Finance v1
-- Run this AFTER supabase/schema.sql in the Supabase SQL Editor.
-- Create family Auth users first, then add their UUIDs to finance_members below.

create table if not exists public.finance_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null check (role in ('owner','manager','staff','viewer')),
  created_at timestamptz not null default now()
);

create or replace function public.is_tiffin_finance_member()
returns boolean language sql stable security definer
set search_path = public set row_security = off as $$
  select exists (
    select 1 from public.finance_members fm where fm.user_id = auth.uid()
  ) or exists (
    select 1 from public.store_admins sa where sa.user_id = auth.uid() and sa.business in ('tiffin','shared')
  );
$$;

create or replace function public.can_write_tiffin_finance()
returns boolean language sql stable security definer
set search_path = public set row_security = off as $
  select exists (
    select 1 from public.finance_members fm
    where fm.user_id = auth.uid() and fm.role in ('owner','manager','staff')
  ) or exists (
    select 1 from public.store_admins sa where sa.user_id = auth.uid() and sa.business in ('tiffin','shared')
  );
$;

create or replace function public.is_tiffin_finance_owner()
returns boolean language sql stable security definer
set search_path = public set row_security = off as $$
  select exists (
    select 1 from public.finance_members fm where fm.user_id = auth.uid() and fm.role = 'owner'
  ) or exists (
    select 1 from public.store_admins sa where sa.user_id = auth.uid() and sa.business in ('tiffin','shared')
  );
$$;

revoke all on function public.is_tiffin_finance_member() from public, anon;
revoke all on function public.is_tiffin_finance_owner() from public, anon;
grant execute on function public.is_tiffin_finance_member() to authenticated;
grant execute on function public.is_tiffin_finance_owner() to authenticated;\nrevoke all on function public.can_write_tiffin_finance() from public, anon;\ngrant execute on function public.can_write_tiffin_finance() to authenticated;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique,
  customer_id uuid references public.customers(id) on delete set null,
  order_type text not null check (order_type in ('individual','bulk')),
  order_date date not null default current_date,
  delivery_date date,
  payment_due_date date,
  description text not null,
  notes text,
  total_amount numeric(12,2) not null check (total_amount >= 0),
  status text not null default 'Pending' check (status in ('Pending','Confirmed','Preparing','Delivered','Cancelled')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists public.jain_tiffin_order_seq;
create or replace function public.set_jain_tiffin_order_number()
returns trigger language plpgsql as $$
begin
  if new.order_number is null then
    new.order_number := 'JT-' || to_char(coalesce(new.order_date,current_date),'YYMM') || '-' || lpad(nextval('public.jain_tiffin_order_seq')::text,5,'0');
  end if;
  return new;
end; $$;
drop trigger if exists set_jain_tiffin_order_number on public.orders;
create trigger set_jain_tiffin_order_number before insert on public.orders
for each row execute function public.set_jain_tiffin_order_number();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  item_name text not null,
  quantity numeric(12,3) not null default 1 check (quantity > 0),
  unit text not null default 'item',
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) generated always as (round(quantity * unit_price,2)) stored,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  entry_type text not null default 'payment' check (entry_type in ('payment','refund')),
  amount numeric(12,2) not null check (amount > 0),
  method text not null check (method in ('Cash','UPI','Bank transfer','Other')),
  paid_at date not null default current_date,
  reference text,
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete restrict,
  category text not null,
  amount numeric(12,2) not null check (amount > 0),
  expense_date date not null default current_date,
  method text not null check (method in ('Cash','UPI','Bank transfer','Other')),
  description text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.payment_followups (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  response text not null check (response in ('reminded','agreed','no_response','refused','disputed')),
  followup_date date not null default current_date,
  next_followup_date date,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.payment_disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  reason text not null,
  status text not null default 'open' check (status in ('open','resolved','withdrawn')),
  resolution_notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.writeoffs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  reason text not null,
  approved_by uuid not null references auth.users(id),
  approved_at timestamptz not null default now()
);

create table if not exists public.finance_audit_logs (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id),
  action text not null,
  table_name text not null,
  record_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists orders_customer_idx on public.orders(customer_id);
create index if not exists orders_date_idx on public.orders(order_date desc);
create index if not exists payments_order_idx on public.payments(order_id);
create index if not exists expenses_order_idx on public.expenses(order_id);
create index if not exists followups_order_idx on public.payment_followups(order_id);

alter table public.finance_members enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.payment_followups enable row level security;
alter table public.payment_disputes enable row level security;
alter table public.writeoffs enable row level security;
alter table public.finance_audit_logs enable row level security;

revoke all on public.finance_members,public.customers,public.orders,public.order_items,public.payments,public.expenses,public.payment_followups,public.payment_disputes,public.writeoffs,public.finance_audit_logs from anon;
grant select on public.finance_members to authenticated;
grant select,insert,update,delete on public.customers,public.orders,public.order_items,public.payments,public.expenses,public.payment_followups,public.payment_disputes to authenticated;
grant select,insert on public.writeoffs,public.finance_audit_logs to authenticated;
grant usage,select on all sequences in schema public to authenticated;

drop policy if exists "Members can view finance membership" on public.finance_members;
create policy "Members can view finance membership" on public.finance_members
for select to authenticated using (public.is_tiffin_finance_member());

drop policy if exists "Owner manages finance members" on public.finance_members;
create policy "Owner manages finance members" on public.finance_members for all to authenticated
using (public.is_tiffin_finance_owner()) with check (public.is_tiffin_finance_owner());

do $$
declare t text;
begin
  foreach t in array array['customers','orders','order_items','payments','expenses','payment_followups','payment_disputes'] loop
    execute format('drop policy if exists "Finance members access %I" on public.%I',t,t);\n    execute format('drop policy if exists "Finance members read %I" on public.%I',t,t);\n    execute format('drop policy if exists "Finance editors insert %I" on public.%I',t,t);\n    execute format('drop policy if exists "Finance editors update %I" on public.%I',t,t);\n    execute format('drop policy if exists "Finance owners delete %I" on public.%I',t,t);
    execute format('create policy "Finance members read %I" on public.%I for select to authenticated using (public.is_tiffin_finance_member())',t,t);
    execute format('create policy "Finance editors insert %I" on public.%I for insert to authenticated with check (public.can_write_tiffin_finance())',t,t);
    execute format('create policy "Finance editors update %I" on public.%I for update to authenticated using (public.can_write_tiffin_finance()) with check (public.can_write_tiffin_finance())',t,t);
    execute format('create policy "Finance owners delete %I" on public.%I for delete to authenticated using (public.is_tiffin_finance_owner())',t,t);
  end loop;
end $$;

drop policy if exists "Owner manages writeoffs" on public.writeoffs;
drop policy if exists "Owner views writeoffs" on public.writeoffs;\ncreate policy "Owner views writeoffs" on public.writeoffs for select to authenticated
using (public.is_tiffin_finance_member());
drop policy if exists "Owner inserts writeoffs" on public.writeoffs;\ncreate policy "Owner inserts writeoffs" on public.writeoffs for insert to authenticated
with check (public.is_tiffin_finance_owner() and approved_by = auth.uid());

drop policy if exists "Finance members view audit logs" on public.finance_audit_logs;
create policy "Finance members view audit logs" on public.finance_audit_logs for select to authenticated
using (public.is_tiffin_finance_member());
drop policy if exists "Finance members add audit logs" on public.finance_audit_logs;
create policy "Finance members add audit logs" on public.finance_audit_logs for insert to authenticated
with check (public.is_tiffin_finance_member() and user_id = auth.uid());

-- The existing Jain Tiffin owner can sign in immediately. Other family members
-- must be added by the owner using their Auth user UUID and chosen role.
insert into public.finance_members(user_id,display_name,role)
select sa.user_id,'Jain Tiffin Owner','owner'
from public.store_admins sa where sa.business in ('tiffin','shared')
on conflict(user_id) do nothing;

-- Example: after creating a family member in Authentication > Users, run:
-- insert into public.finance_members(user_id,display_name,role)
-- values ('AUTH-USER-UUID','Family Member','manager');
