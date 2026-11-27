begin;

-- ==========================================
-- TRADEOS: INDUSTRIAL TRADE FOUNDATION
-- Migration 001
-- ==========================================

create extension if not exists pgcrypto;

-- ENUMS

create type public.organization_type as enum (
  'exporter',
  'importer',
  'consultant'
);

create type public.member_role as enum (
  'owner',
  'admin',
  'operator',
  'reviewer',
  'viewer'
);

create type public.trade_direction as enum (
  'export',
  'import'
);

create type public.trade_status as enum (
  'draft',
  'assessment',
  'evidence_required',
  'under_review',
  'ready',
  'in_transit',
  'delivered',
  'closed'
);

-- USER PROFILES

create table public.profiles (
  id uuid primary key references auth.users(id)
    on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

-- ORGANIZATIONS

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  organization_type public.organization_type not null,
  country_code text not null,
  registration_number text,
  website text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null
    references public.organizations(id) on delete cascade,
  user_id uuid not null
    references auth.users(id) on delete cascade,
  role public.member_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

-- JURISDICTIONS

create table public.jurisdictions (
  code text primary key,
  name text not null,
  jurisdiction_type text not null
    check (jurisdiction_type in ('country', 'trade_bloc')),
  parent_code text references public.jurisdictions(code),
  active boolean not null default true
);

-- INDUSTRIES

create table public.industries (
  code text primary key,
  name text not null,
  description text,
  active boolean not null default false
);

-- TRADE CORRIDORS

create table public.trade_corridors (
  id uuid primary key default gen_random_uuid(),
  origin_code text not null
    references public.jurisdictions(code),
  destination_code text not null
    references public.jurisdictions(code),
  industry_code text not null
    references public.industries(code),
  coverage_status text not null default 'research'
    check (coverage_status in (
      'research', 'testing', 'validated'
    )),
  created_at timestamptz not null default now(),
  unique (origin_code, destination_code, industry_code),
  check (origin_code <> destination_code)
);

-- MANUFACTURING INSTALLATIONS

create table public.installations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations(id),
  name text not null,
  country_code text not null
    references public.jurisdictions(code),
  address text,
  industry_code text
    references public.industries(code),
  production_route text,
  annual_capacity_tonnes numeric
    check (annual_capacity_tonnes >= 0),
  installation_metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);

-- INDUSTRIAL PRODUCTS

create table public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations(id),
  installation_id uuid,
  industry_code text not null
    references public.industries(code),
  name text not null,
  description text,
  product_form text,
  material_grade text,
  hs_code_candidate text,
  classification_status text not null default 'unclassified'
    check (classification_status in (
      'unclassified', 'candidate', 'reviewed'
    )),
  specifications jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (installation_id, organization_id)
    references public.installations(id, organization_id)
);

-- TRADE CASES

create table public.trade_cases (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations(id),
  product_id uuid,
  direction public.trade_direction not null,
  reference text not null,
  title text not null,
  origin_code text not null
    references public.jurisdictions(code),
  destination_code text not null
    references public.jurisdictions(code),
  counterparty_name text,
  quantity_tonnes numeric check (quantity_tonnes > 0),
  contract_value numeric check (contract_value >= 0),
  currency text not null default 'EUR',
  incoterm text,
  expected_shipment_date date,
  status public.trade_status not null default 'draft',
  metadata jsonb not null default '{}',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, reference),
  check (origin_code <> destination_code),
  foreign key (product_id, organization_id)
    references public.products(id, organization_id)
);

-- CONSULTANT CLIENT ENGAGEMENTS
-- Access delegation will be implemented separately.

create table public.client_engagements (
  id uuid primary key default gen_random_uuid(),
  consultant_organization_id uuid not null
    references public.organizations(id),
  client_organization_id uuid not null
    references public.organizations(id),
  engagement_name text not null,
  status text not null default 'pending'
    check (status in ('pending', 'active', 'closed')),
  created_at timestamptz not null default now(),
  check (
    consultant_organization_id <> client_organization_id
  )
);

-- AUDIT EVENTS

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations(id),
  actor_id uuid references auth.users(id),
  event_type text not null,
  entity_type text,
  entity_id uuid,
  event_data jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- INDEXES

create index idx_members_user
  on public.organization_members(user_id);

create index idx_installations_org
  on public.installations(organization_id);

create index idx_products_org
  on public.products(organization_id);

create index idx_trade_cases_org
  on public.trade_cases(organization_id);

create index idx_audit_org
  on public.audit_events(organization_id);

-- ==========================================
-- SECURITY FUNCTIONS
-- ==========================================

create function public.is_org_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = org_id
      and m.user_id = auth.uid()
  );
$$;

create function public.can_edit_org(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = org_id
      and m.user_id = auth.uid()
      and m.role in ('owner', 'admin', 'operator')
  );
$$;

revoke all on function public.is_org_member(uuid)
  from public;

revoke all on function public.can_edit_org(uuid)
  from public;

grant execute on function public.is_org_member(uuid)
  to authenticated;

grant execute on function public.can_edit_org(uuid)
  to authenticated;

-- ==========================================
-- ROW LEVEL SECURITY
-- ==========================================

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.jurisdictions enable row level security;
alter table public.industries enable row level security;
alter table public.trade_corridors enable row level security;
alter table public.installations enable row level security;
alter table public.products enable row level security;
alter table public.trade_cases enable row level security;
alter table public.client_engagements enable row level security;
alter table public.audit_events enable row level security;

-- PROFILE POLICIES

create policy "Read own profile"
on public.profiles for select
to authenticated
using (id = auth.uid());

create policy "Update own profile"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- ORGANIZATION POLICIES

create policy "Read member organizations"
on public.organizations for select
to authenticated
using (public.is_org_member(id));

create policy "Read organization memberships"
on public.organization_members for select
to authenticated
using (public.is_org_member(organization_id));

-- REFERENCE DATA POLICIES

create policy "Read jurisdictions"
on public.jurisdictions for select
to authenticated
using (true);

create policy "Read industries"
on public.industries for select
to authenticated
using (true);

create policy "Read trade corridors"
on public.trade_corridors for select
to authenticated
using (true);

-- INSTALLATION POLICIES

create policy "Read organization installations"
on public.installations for select
to authenticated
using (public.is_org_member(organization_id));

create policy "Create organization installations"
on public.installations for insert
to authenticated
with check (public.can_edit_org(organization_id));

create policy "Update organization installations"
on public.installations for update
to authenticated
using (public.can_edit_org(organization_id))
with check (public.can_edit_org(organization_id));

-- PRODUCT POLICIES

create policy "Read organization products"
on public.products for select
to authenticated
using (public.is_org_member(organization_id));

create policy "Create organization products"
on public.products for insert
to authenticated
with check (public.can_edit_org(organization_id));

create policy "Update organization products"
on public.products for update
to authenticated
using (public.can_edit_org(organization_id))
with check (public.can_edit_org(organization_id));

-- TRADE CASE POLICIES

create policy "Read organization trade cases"
on public.trade_cases for select
to authenticated
using (public.is_org_member(organization_id));

create policy "Create organization trade cases"
on public.trade_cases for insert
to authenticated
with check (
  public.can_edit_org(organization_id)
  and created_by = auth.uid()
);

create policy "Update organization trade cases"
on public.trade_cases for update
to authenticated
using (public.can_edit_org(organization_id))
with check (public.can_edit_org(organization_id));

-- CONSULTANT ENGAGEMENT POLICIES

create policy "Read relevant engagements"
on public.client_engagements for select
to authenticated
using (
  public.is_org_member(consultant_organization_id)
  or public.is_org_member(client_organization_id)
);

-- AUDIT POLICIES

create policy "Read organization audit events"
on public.audit_events for select
to authenticated
using (public.is_org_member(organization_id));

-- ==========================================
-- AUTOMATIC PROFILE CREATION
-- ==========================================

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  );
  return new;
end;
$$;

revoke all on function public.handle_new_user()
  from public;

create trigger tradeos_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

insert into public.profiles (id, full_name)
select id, coalesce(raw_user_meta_data ->> 'full_name', '')
from auth.users
on conflict (id) do nothing;

-- ==========================================
-- SECURE ORGANIZATION ONBOARDING
-- ==========================================

create function public.create_organization(
  p_name text,
  p_type public.organization_type,
  p_country text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_org_id uuid;
begin

  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_name is null
    or length(trim(p_name)) < 2 then
    raise exception 'Organization name is required';
  end if;

  if not exists (
    select 1 from public.jurisdictions
    where code = upper(p_country)
      and jurisdiction_type = 'country'
      and active = true
  ) then
    raise exception 'Unsupported country';
  end if;

  insert into public.organizations (
    name,
    organization_type,
    country_code,
    created_by
  )
  values (
    trim(p_name),
    p_type,
    upper(p_country),
    auth.uid()
  )
  returning id into new_org_id;

  insert into public.organization_members (
    organization_id,
    user_id,
    role
  )
  values (
    new_org_id,
    auth.uid(),
    'owner'
  );

  insert into public.audit_events (
    organization_id,
    actor_id,
    event_type,
    entity_type,
    entity_id
  )
  values (
    new_org_id,
    auth.uid(),
    'organization.created',
    'organization',
    new_org_id
  );

  return new_org_id;
end;
$$;

revoke all on function public.create_organization(
  text, public.organization_type, text
) from public;

grant execute on function public.create_organization(
  text, public.organization_type, text
) to authenticated;

-- ==========================================
-- INITIAL REFERENCE DATA
-- ==========================================

insert into public.jurisdictions
  (code, name, jurisdiction_type)
values
  ('EU', 'European Union', 'trade_bloc'),
  ('IN', 'India', 'country'),
  ('GB', 'United Kingdom', 'country'),
  ('US', 'United States', 'country'),
  ('AE', 'United Arab Emirates', 'country'),
  ('KR', 'South Korea', 'country'),
  ('JP', 'Japan', 'country'),
  ('CN', 'China', 'country'),
  ('TR', 'Turkey', 'country'),
  ('BR', 'Brazil', 'country'),
  ('AU', 'Australia', 'country'),
  ('CA', 'Canada', 'country');

insert into public.jurisdictions
  (code, name, jurisdiction_type, parent_code)
values
  ('DE', 'Germany', 'country', 'EU'),
  ('NL', 'Netherlands', 'country', 'EU'),
  ('FR', 'France', 'country', 'EU'),
  ('IT', 'Italy', 'country', 'EU'),
  ('ES', 'Spain', 'country', 'EU'),
  ('BE', 'Belgium', 'country', 'EU'),
  ('PL', 'Poland', 'country', 'EU'),
  ('SE', 'Sweden', 'country', 'EU');

alter table public.organizations
add constraint organizations_country_fk
foreign key (country_code)
references public.jurisdictions(code);

insert into public.industries
  (code, name, description, active)
values
  (
    'steel',
    'Steel',
    'Industrial steel products and manufacturing',
    true
  ),
  (
    'aluminium',
    'Aluminium',
    'Aluminium manufacturing and international trade',
    false
  ),
  (
    'batteries',
    'Batteries',
    'Battery manufacturing, traceability and trade',
    false
  );

insert into public.trade_corridors (
  origin_code,
  destination_code,
  industry_code,
  coverage_status
)
values
  ('IN', 'DE', 'steel', 'research'),
  ('IN', 'NL', 'steel', 'research'),
  ('IN', 'GB', 'steel', 'research'),
  ('AE', 'NL', 'aluminium', 'research'),
  ('KR', 'DE', 'batteries', 'research');

commit;