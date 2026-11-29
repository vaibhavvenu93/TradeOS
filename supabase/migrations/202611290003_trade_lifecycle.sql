begin;

-- TRADEOS MIGRATION 003
-- Industrial trade lifecycle and execution engine

-- ==========================================
-- CHECKPOINT DEFINITIONS
-- ==========================================

create table public.lifecycle_templates (
  code text primary key,
  sequence_number integer not null unique,
  title text not null,
  description text not null,
  responsible_party text not null
    check (responsible_party in (
      'manufacturer',
      'exporter',
      'importer',
      'logistics',
      'shared'
    )),
  template_version integer not null default 1,
  active boolean not null default true
);

insert into public.lifecycle_templates (
  code,
  sequence_number,
  title,
  description,
  responsible_party
)
values
(
  'raw_material',
  1,
  'Raw material traceability',
  'Establish supplier and material origin evidence.',
  'manufacturer'
),
(
  'manufacturing',
  2,
  'Manufacturing',
  'Establish production installation and process records.',
  'manufacturer'
),
(
  'qualification',
  3,
  'Product qualification',
  'Review technical specifications and quality evidence.',
  'manufacturer'
),
(
  'classification',
  4,
  'Product classification',
  'Determine applicable customs classification.',
  'shared'
),
(
  'market_eligibility',
  5,
  'Market eligibility',
  'Assess applicable market access requirements.',
  'shared'
),
(
  'commercial',
  6,
  'Commercial agreement',
  'Review commercial terms and contractual responsibilities.',
  'shared'
),
(
  'export_readiness',
  7,
  'Export readiness',
  'Prepare applicable export documentation and permissions.',
  'exporter'
),
(
  'export_clearance',
  8,
  'Export clearance',
  'Record origin-country customs clearance.',
  'exporter'
),
(
  'transit',
  9,
  'International transit',
  'Track freight and shipment movements.',
  'logistics'
),
(
  'pre_arrival',
  10,
  'Pre-arrival assessment',
  'Assess destination-country requirements before arrival.',
  'importer'
),
(
  'import_clearance',
  11,
  'Import clearance',
  'Record destination-country customs clearance.',
  'importer'
),
(
  'delivery',
  12,
  'Delivery',
  'Record receipt and reconcile shipment details.',
  'shared'
),
(
  'post_trade',
  13,
  'Post-trade obligations',
  'Track applicable reporting and evidence retention.',
  'shared'
);

-- ==========================================
-- ORGANIZATION-SAFE TRADE RELATIONSHIPS
-- ==========================================

alter table public.trade_cases
add constraint trade_cases_id_org_unique
unique (id, organization_id);

-- ==========================================
-- TRANSACTION CHECKPOINTS
-- ==========================================

create table public.trade_checkpoints (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id),

  trade_case_id uuid not null,

  checkpoint_code text not null
    references public.lifecycle_templates(code),

  sequence_number integer not null,
  title text not null,
  description text not null,

  template_version integer not null default 1,

  responsible_party text not null
    check (responsible_party in (
      'manufacturer',
      'exporter',
      'importer',
      'logistics',
      'shared'
    )),

  status text not null default 'pending'
    check (status in (
      'pending',
      'in_progress',
      'blocked',
      'under_review',
      'completed'
    )),

  due_date date,
  notes text,
  blocker_reason text,

  completed_at timestamptz,
  completed_by uuid references auth.users(id),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (trade_case_id, checkpoint_code),
  unique (trade_case_id, sequence_number),

  foreign key (trade_case_id, organization_id)
    references public.trade_cases(id, organization_id)
    on delete cascade,

  check (
    status <> 'blocked'
    or nullif(trim(blocker_reason), '') is not null
  )
);

create index idx_trade_checkpoints_org
on public.trade_checkpoints(organization_id);

create index idx_trade_checkpoints_case_status
on public.trade_checkpoints(trade_case_id, status);

create index idx_trade_checkpoints_due
on public.trade_checkpoints(organization_id, due_date);

-- ==========================================
-- ROW LEVEL SECURITY
-- ==========================================

alter table public.lifecycle_templates
enable row level security;

alter table public.trade_checkpoints
enable row level security;

create policy "Read lifecycle templates"
on public.lifecycle_templates
for select to authenticated
using (true);

create policy "Read organization checkpoints"
on public.trade_checkpoints
for select to authenticated
using (
  public.is_org_member(organization_id)
);

create policy "Update organization checkpoints"
on public.trade_checkpoints
for update to authenticated
using (
  public.can_edit_org(organization_id)
)
with check (
  public.can_edit_org(organization_id)
);

-- Explicitly restrict client permissions.

revoke all on public.lifecycle_templates
from public, anon, authenticated;

grant select on public.lifecycle_templates
to authenticated;

revoke all on public.trade_checkpoints
from public, anon, authenticated;

grant select on public.trade_checkpoints
to authenticated;

grant update (
  status,
  due_date,
  notes,
  blocker_reason
)
on public.trade_checkpoints
to authenticated;

-- ==========================================
-- TRADE CASE PERMISSION HARDENING
-- ==========================================

revoke insert, update, delete
on public.trade_cases
from public, anon, authenticated;

grant insert (
  organization_id,
  product_id,
  direction,
  reference,
  title,
  origin_code,
  destination_code,
  counterparty_name,
  quantity_tonnes,
  contract_value,
  currency,
  incoterm,
  expected_shipment_date,
  status,
  created_by
)
on public.trade_cases
to authenticated;

alter policy "Create organization trade cases"
on public.trade_cases
with check (
  public.can_edit_org(organization_id)
  and created_by = auth.uid()
  and status = 'draft'
);

-- Transaction editing will be introduced through
-- controlled operations with checkpoint invalidation.
-- No direct authenticated trade case updates for now.

-- Protect the audit ledger.

revoke insert, update, delete
on public.audit_events
from public, anon, authenticated;

-- ==========================================
-- AUTOMATIC CHECKPOINT GENERATION
-- ==========================================

create function public.initialize_trade_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

  insert into public.trade_checkpoints (
    organization_id,
    trade_case_id,
    checkpoint_code,
    sequence_number,
    title,
    description,
    responsible_party,
    template_version
  )
  select
    new.organization_id,
    new.id,
    t.code,
    t.sequence_number,
    t.title,
    t.description,
    t.responsible_party,
    t.template_version
  from public.lifecycle_templates t
  where t.active = true;

  insert into public.audit_events (
    organization_id,
    actor_id,
    event_type,
    entity_type,
    entity_id,
    event_data
  )
  values (
    new.organization_id,
    auth.uid(),
    'trade_case.created',
    'trade_case',
    new.id,
    jsonb_build_object(
      'reference', new.reference,
      'direction', new.direction,
      'origin', new.origin_code,
      'destination', new.destination_code
    )
  );

  return new;
end;
$$;

revoke all on function public.initialize_trade_lifecycle()
from public, anon, authenticated;

create trigger trade_lifecycle_initialized
after insert on public.trade_cases
for each row
execute function public.initialize_trade_lifecycle();

-- ==========================================
-- CHECKPOINT STATUS MANAGEMENT
-- ==========================================

create function public.manage_checkpoint_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin

  new.updated_at := now();

  if new.status = 'completed' then

    if old.status is distinct from new.status then
      new.completed_at := now();
      new.completed_by := auth.uid();
    end if;

  else
    new.completed_at := null;
    new.completed_by := null;
  end if;

  if new.status <> 'blocked' then
    new.blocker_reason := null;
  end if;

  return new;
end;
$$;

create trigger checkpoint_before_update
before update on public.trade_checkpoints
for each row
execute function public.manage_checkpoint_update();

-- ==========================================
-- CHECKPOINT AUDIT EVENTS
-- ==========================================

create function public.record_checkpoint_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

  insert into public.audit_events (
    organization_id,
    actor_id,
    event_type,
    entity_type,
    entity_id,
    event_data
  )
  values (
    new.organization_id,
    auth.uid(),
    'checkpoint.updated',
    'trade_checkpoint',
    new.id,
    jsonb_build_object(
      'trade_case_id', new.trade_case_id,
      'checkpoint_code', new.checkpoint_code,
      'previous_status', old.status,
      'new_status', new.status,
      'previous_due_date', old.due_date,
      'new_due_date', new.due_date,
      'notes_changed',
        new.notes is distinct from old.notes,
      'blocker_changed',
        new.blocker_reason is distinct from old.blocker_reason
    )
  );

  return new;
end;
$$;

revoke all on function public.record_checkpoint_audit()
from public, anon, authenticated;

create trigger checkpoint_after_update
after update on public.trade_checkpoints
for each row
when (old.* is distinct from new.*)
execute function public.record_checkpoint_audit();

-- ==========================================
-- BACKFILL EXISTING TRADE CASES
-- ==========================================

insert into public.trade_checkpoints (
  organization_id,
  trade_case_id,
  checkpoint_code,
  sequence_number,
  title,
  description,
  responsible_party,
  template_version
)
select
  c.organization_id,
  c.id,
  t.code,
  t.sequence_number,
  t.title,
  t.description,
  t.responsible_party,
  t.template_version
from public.trade_cases c
cross join public.lifecycle_templates t
where t.active = true
on conflict (trade_case_id, checkpoint_code)
do nothing;

insert into public.audit_events (
  organization_id,
  actor_id,
  event_type,
  entity_type,
  entity_id,
  event_data
)
select
  c.organization_id,
  null,
  'trade_case.lifecycle_initialized',
  'trade_case',
  c.id,
  jsonb_build_object(
    'source', 'migration_003',
    'reference', c.reference
  )
from public.trade_cases c;

commit;
