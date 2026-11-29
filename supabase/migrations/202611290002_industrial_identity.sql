begin;

-- TRADEOS MIGRATION 002
-- Industrial identity and audit infrastructure

alter table public.organizations
add column if not exists business_description text,
add column if not exists registered_address text,
add column if not exists business_email text,
add column if not exists updated_at timestamptz
not null default now();

-- BUSINESS REGISTRATIONS

create table public.organization_registrations (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  registration_type text not null
    check (registration_type in (
      'IEC', 'GSTIN', 'PAN', 'CIN',
      'EORI', 'VAT', 'LEI', 'OTHER'
    )),

  registration_number text not null
    check (length(trim(registration_number)) > 0),

  issuing_country text not null
    references public.jurisdictions(code),

  issuing_authority text,
  issued_on date,
  expires_on date,

  verification_status text not null
    default 'unverified'
    check (verification_status in (
      'unverified', 'pending', 'verified', 'rejected'
    )),

  created_at timestamptz not null default now(),

  unique (
    organization_id,
    registration_type,
    issuing_country,
    registration_number
  ),

  check (
    expires_on is null
    or issued_on is null
    or expires_on >= issued_on
  )
);

create index idx_org_registrations_org
on public.organization_registrations(organization_id);

alter table public.organization_registrations
enable row level security;

create policy "Read organization registrations"
on public.organization_registrations
for select to authenticated
using (
  public.is_org_member(organization_id)
);

create policy "Create organization registrations"
on public.organization_registrations
for insert to authenticated
with check (
  public.can_edit_org(organization_id)
  and verification_status = 'unverified'
);

-- ORGANIZATION PROFILE EDITING

create policy "Update organization identity"
on public.organizations
for update to authenticated
using (
  public.can_edit_org(id)
)
with check (
  public.can_edit_org(id)
);

-- Restrict direct updates to permitted columns.

revoke update on public.organizations
from public, anon, authenticated;

grant update (
  name,
  legal_name,
  registration_number,
  website,
  business_description,
  registered_address,
  business_email
)
on public.organizations
to authenticated;

grant select on public.organization_registrations
to authenticated;

revoke insert, update, delete
on public.organization_registrations
from public, anon, authenticated;

grant insert (
  organization_id,
  registration_type,
  registration_number,
  issuing_country,
  issuing_authority,
  issued_on,
  expires_on
)
on public.organization_registrations
to authenticated;

-- MANUFACTURING IDENTITY

alter table public.installations
add column if not exists ownership_type text
not null default 'unknown'
check (
  ownership_type in (
    'owned', 'contract', 'supplier', 'unknown'
  )
),
add column if not exists operator_name text,
add column if not exists city text,
add column if not exists updated_at timestamptz
not null default now();

-- PRODUCT IDENTITY

alter table public.products
add column if not exists internal_sku text,
add column if not exists material_standard text,
add column if not exists updated_at timestamptz
not null default now();

-- Prevent clients from self-approving classifications
-- or moving records between organizations.

revoke insert, update on public.products
from public, anon, authenticated;

grant insert (
  organization_id,
  installation_id,
  industry_code,
  name,
  description,
  product_form,
  material_grade,
  hs_code_candidate,
  specifications,
  internal_sku,
  material_standard
)
on public.products to authenticated;

grant update (
  installation_id,
  industry_code,
  name,
  description,
  product_form,
  material_grade,
  hs_code_candidate,
  specifications,
  internal_sku,
  material_standard
)
on public.products to authenticated;

revoke update on public.installations
from public, anon, authenticated;

grant update (
  name,
  country_code,
  address,
  industry_code,
  production_route,
  annual_capacity_tonnes,
  installation_metadata,
  ownership_type,
  operator_name,
  city
)
on public.installations to authenticated;

-- PRODUCT CLASSIFICATION STATUS

create function public.set_product_candidate_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.classification_status :=
      case
        when nullif(trim(new.hs_code_candidate), '') is null
        then 'unclassified'
        else 'candidate'
      end;
  elsif new.hs_code_candidate is distinct from old.hs_code_candidate
     or new.specifications is distinct from old.specifications
     or new.material_grade is distinct from old.material_grade
     or new.product_form is distinct from old.product_form
     or new.material_standard is distinct from old.material_standard
     or new.description is distinct from old.description
     or new.name is distinct from old.name
     or new.industry_code is distinct from old.industry_code
     or new.installation_id is distinct from old.installation_id
  then
    new.classification_status :=
      case
        when nullif(trim(new.hs_code_candidate), '') is null
        then 'unclassified'
        else 'candidate'
      end;
  end if;

  return new;
end;
$$;

create trigger product_candidate_status
before insert or update on public.products
for each row
execute function public.set_product_candidate_status();

-- UPDATED TIMESTAMPS

create function public.touch_industrial_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger organizations_touch_updated
before update on public.organizations
for each row
execute function public.touch_industrial_updated_at();

create trigger installations_touch_updated
before update on public.installations
for each row
execute function public.touch_industrial_updated_at();

create trigger products_touch_updated
before update on public.products
for each row
execute function public.touch_industrial_updated_at();

-- AUTOMATIC INDUSTRIAL AUDIT EVENTS

create function public.record_industrial_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_org uuid;
  target_entity text;
  target_event text;
begin

  if tg_table_name = 'organizations' then
    target_org := new.id;
    target_entity := 'organization';

  elsif tg_table_name = 'installations' then
    target_org := new.organization_id;
    target_entity := 'installation';

  elsif tg_table_name = 'products' then
    target_org := new.organization_id;
    target_entity := 'product';

  elsif tg_table_name = 'organization_registrations' then
    target_org := new.organization_id;
    target_entity := 'registration';

  else
    raise exception 'Unsupported audit entity';
  end if;

  target_event := target_entity ||
    case
      when tg_op = 'INSERT' then '.created'
      else '.updated'
    end;

  insert into public.audit_events (
    organization_id,
    actor_id,
    event_type,
    entity_type,
    entity_id,
    event_data
  )
  values (
    target_org,
    auth.uid(),
    target_event,
    target_entity,
    new.id,
    jsonb_build_object('source', 'database_trigger')
  );

  return new;
end;
$$;

revoke all on function public.record_industrial_audit()
from public, anon, authenticated;

create trigger organization_identity_audit
after update on public.organizations
for each row
execute function public.record_industrial_audit();

create trigger installation_identity_audit
after insert or update on public.installations
for each row
execute function public.record_industrial_audit();

create trigger product_identity_audit
after insert or update on public.products
for each row
execute function public.record_industrial_audit();

create trigger registration_identity_audit
after insert or update on public.organization_registrations
for each row
execute function public.record_industrial_audit();

commit;
