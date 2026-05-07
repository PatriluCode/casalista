-- =========================================
-- CASALISTA - SQL COMPLETO V1
-- Supabase PostgreSQL
-- =========================================

create extension if not exists "pgcrypto";

create table if not exists household_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text,
  role text default 'member',
  created_at timestamptz default now()
);

create table if not exists inventory_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  quantity numeric default 1,
  unit text default 'unidad',
  location text,
  purchase_date date,
  expiry_date date,
  notes text,
  status text default 'available',
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  quantity numeric default 1,
  unit text default 'unidad',
  priority text default 'media',
  completed boolean default false,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_inventory_name on inventory_items(name);
create index if not exists idx_inventory_category on inventory_items(category);
create index if not exists idx_inventory_expiry on inventory_items(expiry_date);
create index if not exists idx_shopping_completed on shopping_list_items(completed);
create index if not exists idx_shopping_category on shopping_list_items(category);

create or replace function update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists update_inventory_updated_at on inventory_items;
create trigger update_inventory_updated_at
before update on inventory_items
for each row
execute function update_updated_at_column();

drop trigger if exists update_shopping_updated_at on shopping_list_items;
create trigger update_shopping_updated_at
before update on shopping_list_items
for each row
execute function update_updated_at_column();

alter table household_members enable row level security;
alter table inventory_items enable row level security;
alter table shopping_list_items enable row level security;

drop policy if exists "Authenticated users can view household members" on household_members;
drop policy if exists "Authenticated users can insert household members" on household_members;
drop policy if exists "Authenticated users can view inventory" on inventory_items;
drop policy if exists "Authenticated users can insert inventory" on inventory_items;
drop policy if exists "Authenticated users can update inventory" on inventory_items;
drop policy if exists "Authenticated users can delete inventory" on inventory_items;
drop policy if exists "Authenticated users can view shopping list" on shopping_list_items;
drop policy if exists "Authenticated users can insert shopping list" on shopping_list_items;
drop policy if exists "Authenticated users can update shopping list" on shopping_list_items;
drop policy if exists "Authenticated users can delete shopping list" on shopping_list_items;

create policy "Authenticated users can view household members"
on household_members for select to authenticated using (true);

create policy "Authenticated users can insert household members"
on household_members for insert to authenticated with check (true);

create policy "Authenticated users can view inventory"
on inventory_items for select to authenticated using (true);

create policy "Authenticated users can insert inventory"
on inventory_items for insert to authenticated with check (true);

create policy "Authenticated users can update inventory"
on inventory_items for update to authenticated using (true) with check (true);

create policy "Authenticated users can delete inventory"
on inventory_items for delete to authenticated using (true);

create policy "Authenticated users can view shopping list"
on shopping_list_items for select to authenticated using (true);

create policy "Authenticated users can insert shopping list"
on shopping_list_items for insert to authenticated with check (true);

create policy "Authenticated users can update shopping list"
on shopping_list_items for update to authenticated using (true) with check (true);

create policy "Authenticated users can delete shopping list"
on shopping_list_items for delete to authenticated using (true);
