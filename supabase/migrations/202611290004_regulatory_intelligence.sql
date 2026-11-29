begin;

-- TRADEOS MIGRATION 004
-- Regulatory intelligence foundation

create table public.regulatory_sources (
  id uuid primary key default gen_random_uuid(),
  jurisdiction_code text not null
    references public.jurisdictions(code),
  name text not null,
  authority_name text not null,
  source_url text not null,
  source_type text not null
    check (source_type in (
      'legislation',
      'government_portal',
      'customs_database',
      'official_guidance',
      'official_notice'
    )),
  last_checked_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (source_url)
);

create table public.regulations (
  id uuid primary key default gen_random_uuid(),
  jurisdiction_code text not null
    references public.jurisdictions(code),
  code text not null unique,
  name text not null,
  description text,
  regulation_category text not null
    check (regulation_category in (
      'customs',
      'carbon',
      'market_access',
      'trade_remedy',
      'product_standard',
      'registration',
      'documentation',
      'tax',
      'reporting',
      'traceability'
    )),
  created_at timestamptz not null default now()
);

create table public.regulation_versions (
  id uuid primary key default gen_random_uuid(),
  regulation_id uuid not null
    references public.regulations(id),
  source_id uuid not null
    references public.regulatory_sources(id),
  version_number integer not null
    check (version_number > 0),
  legal_reference text,
  source_locator text,
  effective_from date,
  effective_until date,
  summary text,
  review_status text not null default 'draft'
    check (review_status in (
      'draft',
      'under_review',
      'verified',
      'superseded'
    )),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (regulation_id, version_number),
  check (
    effective_until is null
    or effective_from is null
    or effective_until >= effective_from
  ),
  check (
    review_status <> 'verified'
    or (
      reviewed_by is not null
      and reviewed_at is not null
      and effective_from is not null
      and legal_reference is not null
      and source_locator is not null
    )
  )
);

create table public.regulatory_rules (
  id uuid primary key default gen_random_uuid(),
  regulation_version_id uuid not null
    references public.regulation_versions(id),
  rule_code text not null,
  title text not null,
  description text,
  industry_code text
    references public.industries(code),
  origin_code text
    references public.jurisdictions(code),
  destination_code text
    references public.jurisdictions(code),
  trade_direction public.trade_direction,
  hs_prefixes text[] not null default '{}',
  applicability_conditions jsonb
    not null default '{}',
  priority integer not null default 100,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (regulation_version_id, rule_code),
  check (
    jsonb_typeof(applicability_conditions) = 'object'
  )
);

create table public.regulatory_requirements (
  id uuid primary key default gen_random_uuid(),
  rule_id uuid not null
    references public.regulatory_rules(id),
  requirement_code text not null,
  title text not null,
  description text not null,
  legal_reference text,
  responsible_party text not null
    check (responsible_party in (
      'manufacturer',
      'exporter',
      'importer',
      'logistics',
      'shared'
    )),
  checkpoint_code text not null
    references public.lifecycle_templates(code),
  requirement_type text not null
    check (requirement_type in (
      'registration',
      'authorization',
      'document',
      'declaration',
      'calculation',
      'certificate',
      'verification',
      'reporting',
      'payment',
      'manual_review'
    )),
  evidence_specification jsonb
    not null default '{}',
  severity text not null default 'review'
    check (severity in (
      'informational',
      'review',
      'blocking'
    )),
  created_at timestamptz not null default now(),
  unique (rule_id, requirement_code)
);

create table public.trade_assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations(id),
  trade_case_id uuid not null,
  requirement_id uuid not null
    references public.regulatory_requirements(id),
  applicability_status text not null default 'unknown'
    check (applicability_status in (
      'unknown',
      'applicable',
      'not_applicable',
      'conditional'
    )),
  assessment_status text not null default 'pending'
    check (assessment_status in (
      'pending',
      'evidence_required',
      'under_review',
      'satisfied',
      'not_satisfied'
    )),
  assessment_reason text,
  input_snapshot jsonb not null default '{}',
  evidence_references jsonb not null default '[]',
  engine_version text,
  assessed_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (trade_case_id, organization_id)
    references public.trade_cases(id, organization_id)
    on delete cascade,
  check (
    jsonb_typeof(input_snapshot) = 'object'
  ),
  check (
    jsonb_typeof(evidence_references) = 'array'
  ),
  check (
    assessment_status <> 'satisfied'
    or (
      applicability_status = 'applicable'
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

-- INDEXES

create index idx_regulations_jurisdiction
on public.regulations(jurisdiction_code);

create index idx_regulation_versions_regulation
on public.regulation_versions(regulation_id);

create index idx_regulatory_rules_industry
on public.regulatory_rules(industry_code);

create index idx_regulatory_rules_corridor
on public.regulatory_rules(
  origin_code, destination_code
);

create index idx_regulatory_requirements_rule
on public.regulatory_requirements(rule_id);

create index idx_trade_assessments_org
on public.trade_assessments(organization_id);

create index idx_trade_assessments_case
on public.trade_assessments(
  trade_case_id, assessment_status
);

-- ROW LEVEL SECURITY

alter table public.regulatory_sources
enable row level security;

alter table public.regulations
enable row level security;

alter table public.regulation_versions
enable row level security;

alter table public.regulatory_rules
enable row level security;

alter table public.regulatory_requirements
enable row level security;

alter table public.trade_assessments
enable row level security;

-- REFERENCE DATA: AUTHENTICATED READ ONLY

create policy "Read regulatory sources"
on public.regulatory_sources
for select to authenticated
using (true);

create policy "Read regulations"
on public.regulations
for select to authenticated
using (true);

create policy "Read regulation versions"
on public.regulation_versions
for select to authenticated
using (true);

create policy "Read regulatory rules"
on public.regulatory_rules
for select to authenticated
using (true);

create policy "Read regulatory requirements"
on public.regulatory_requirements
for select to authenticated
using (true);

create policy "Read organization assessments"
on public.trade_assessments
for select to authenticated
using (
  public.is_org_member(organization_id)
);

-- NO DIRECT CLIENT WRITES
-- Assessment creation and review will use
-- controlled database functions.

revoke all on
  public.regulatory_sources,
  public.regulations,
  public.regulation_versions,
  public.regulatory_rules,
  public.regulatory_requirements,
  public.trade_assessments
from public, anon, authenticated;

grant select on
  public.regulatory_sources,
  public.regulations,
  public.regulation_versions,
  public.regulatory_rules,
  public.regulatory_requirements,
  public.trade_assessments
to authenticated;

commit;
