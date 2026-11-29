begin;

-- TRADEOS MIGRATION 006
-- Regulatory assessment execution engine
-- Version 0.1: candidate requirement discovery

create table public.assessment_runs (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id),

  trade_case_id uuid not null,

  initiated_by uuid not null
    references auth.users(id),

  engine_version text not null,

  input_snapshot jsonb not null default '{}',

  coverage_status text not null
    check (coverage_status in (
      'research_only',
      'no_coverage',
      'insufficient_input'
    )),

  requirement_count integer not null default 0
    check (requirement_count >= 0),

  created_at timestamptz not null default now(),

  unique (id, trade_case_id, organization_id),

  foreign key (trade_case_id, organization_id)
    references public.trade_cases(id, organization_id)
    on delete cascade
);

alter table public.trade_assessments
add column assessment_run_id uuid;

alter table public.trade_assessments
add constraint assessment_run_case_fk
foreign key (
  assessment_run_id,
  trade_case_id,
  organization_id
)
references public.assessment_runs(
  id,
  trade_case_id,
  organization_id
)
on delete cascade;

create unique index idx_assessment_run_requirement
on public.trade_assessments(
  assessment_run_id,
  requirement_id
);

create index idx_assessment_runs_case
on public.assessment_runs(
  organization_id,
  trade_case_id,
  created_at desc
);

alter table public.assessment_runs
enable row level security;

create policy "Read organization assessment runs"
on public.assessment_runs
for select to authenticated
using (
  public.is_org_member(organization_id)
);

revoke all on public.assessment_runs
from public, anon, authenticated;

grant select on public.assessment_runs
to authenticated;

-- JURISDICTION RESOLVER
-- Example: Germany resolves to DE and EU.
-- UNION prevents infinite recursion in a cyclic hierarchy.

create function public.resolve_jurisdiction_scope(
  p_code text
)
returns text[]
language sql
stable
security invoker
set search_path = ''
as $$
  with recursive scope as (
    select j.code, j.parent_code
    from public.jurisdictions j
    where j.code = p_code
      and j.active = true

    union

    select j.code, j.parent_code
    from public.jurisdictions j
    join scope s on j.code = s.parent_code
    where j.active = true
  )
  select coalesce(
    array_agg(code order by code),
    array[]::text[]
  )
  from scope;
$$;

revoke all on function
public.resolve_jurisdiction_scope(text)
from public, anon, authenticated;

grant execute on function
public.resolve_jurisdiction_scope(text)
to authenticated;

-- ASSESSMENT ENGINE

create function public.run_trade_assessment(
  p_organization_id uuid,
  p_trade_case_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_case public.trade_cases%rowtype;
  v_product public.products%rowtype;

  v_run_id uuid;
  v_actor uuid;

  v_origin_scope text[];
  v_destination_scope text[];

  v_snapshot jsonb;
  v_missing_inputs jsonb := '[]'::jsonb;

  v_count integer := 0;
  v_coverage text;

  v_engine_version text := '0.1.0';
begin

  -- AUTHENTICATION AND AUTHORIZATION

  v_actor := auth.uid();

  if v_actor is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

  if not coalesce(
    public.can_edit_org(p_organization_id),
    false
  ) then
    raise exception 'Assessment access denied'
      using errcode = '42501';
  end if;

  -- LOAD THE TRADE CASE
  -- Lock case to serialize assessments for this transaction.

  select *
  into v_case
  from public.trade_cases
  where id = p_trade_case_id
    and organization_id = p_organization_id
  for update;

  if not found then
    raise exception 'Trade case not found'
      using errcode = 'P0002';
  end if;

  if v_case.product_id is not null then
    select *
    into v_product
    from public.products
    where id = v_case.product_id
      and organization_id = p_organization_id
    for share;
  end if;

  -- RESOLVE JURISDICTION HIERARCHIES

  v_origin_scope :=
    public.resolve_jurisdiction_scope(
      v_case.origin_code
    );

  v_destination_scope :=
    public.resolve_jurisdiction_scope(
      v_case.destination_code
    );

  -- IDENTIFY MISSING OR UNVERIFIED INPUTS

  if v_product.id is null then
    v_missing_inputs :=
      v_missing_inputs ||
      jsonb_build_array('product_identity');
  end if;

  if v_product.industry_code is null then
    v_missing_inputs :=
      v_missing_inputs ||
      jsonb_build_array('industry_classification');
  end if;

  if nullif(
    trim(v_product.hs_code_candidate), ''
  ) is null then
    v_missing_inputs :=
      v_missing_inputs ||
      jsonb_build_array('hs_classification');

  elsif v_product.classification_status
    is distinct from 'reviewed' then

    v_missing_inputs :=
      v_missing_inputs ||
      jsonb_build_array('reviewed_classification');
  end if;

  if v_case.expected_shipment_date is null then
    v_missing_inputs :=
      v_missing_inputs ||
      jsonb_build_array('expected_shipment_date');
  end if;

  if v_case.quantity_tonnes is null then
    v_missing_inputs :=
      v_missing_inputs ||
      jsonb_build_array('shipment_quantity');
  end if;

  if v_case.contract_value is null then
    v_missing_inputs :=
      v_missing_inputs ||
      jsonb_build_array('contract_value');
  end if;

  if nullif(trim(v_case.incoterm), '') is null then
    v_missing_inputs :=
      v_missing_inputs ||
      jsonb_build_array('incoterm');
  end if;

  if cardinality(v_origin_scope) = 0
    or cardinality(v_destination_scope) = 0 then

    v_missing_inputs :=
      v_missing_inputs ||
      jsonb_build_array('jurisdiction_scope');
  end if;

  -- IMMUTABLE INPUT SNAPSHOT

  v_snapshot := jsonb_build_object(
    'trade_case_id', v_case.id,
    'direction', v_case.direction,
    'origin_code', v_case.origin_code,
    'destination_code', v_case.destination_code,
    'origin_scope', to_jsonb(v_origin_scope),
    'destination_scope', to_jsonb(v_destination_scope),
    'product_id', v_product.id,
    'product_name', v_product.name,
    'industry_code', v_product.industry_code,
    'material_grade', v_product.material_grade,
    'product_form', v_product.product_form,
    'specifications', v_product.specifications,
    'hs_code_candidate', v_product.hs_code_candidate,
    'classification_status',
      v_product.classification_status,
    'quantity_tonnes', v_case.quantity_tonnes,
    'contract_value', v_case.contract_value,
    'currency', v_case.currency,
    'incoterm', v_case.incoterm,
    'expected_shipment_date',
      v_case.expected_shipment_date,
    'missing_inputs', v_missing_inputs,
    'legal_evaluation_enabled', false
  );

  v_coverage :=
    case
      when v_product.industry_code is null
        or cardinality(v_origin_scope) = 0
        or cardinality(v_destination_scope) = 0
      then 'insufficient_input'
      else 'research_only'
    end;

  -- CREATE A NEW ASSESSMENT RUN

  insert into public.assessment_runs (
    organization_id,
    trade_case_id,
    initiated_by,
    engine_version,
    input_snapshot,
    coverage_status
  )
  values (
    p_organization_id,
    p_trade_case_id,
    v_actor,
    v_engine_version,
    v_snapshot,
    v_coverage
  )
  returning id into v_run_id;

  -- DISCOVER CANDIDATE REGULATORY REQUIREMENTS
  -- Draft rules are included for research only.
  -- No legal applicability is established by this engine.

  if v_coverage <> 'insufficient_input' then

    insert into public.trade_assessments (
      organization_id,
      trade_case_id,
      requirement_id,
      assessment_run_id,
      applicability_status,
      assessment_status,
      assessment_reason,
      input_snapshot,
      engine_version
    )
    select
      p_organization_id,
      p_trade_case_id,
      req.id,
      v_run_id,
      'unknown',
      'under_review',

      case
        when rv.review_status <> 'verified'
          or rr.active = false
        then
          'Research template: legal scope requires verification.'
        else
          'Candidate requirement: legal evaluation is not enabled.'
      end,

      v_snapshot || jsonb_build_object(
        'regulation_code', r.code,
        'regulation_name', r.name,
        'regulation_version_id', rv.id,
        'version_number', rv.version_number,
        'review_status', rv.review_status,
        'rule_id', rr.id,
        'rule_code', rr.rule_code,
        'rule_active', rr.active,
        'rule_conditions', rr.applicability_conditions,
        'rule_hs_prefixes', to_jsonb(rr.hs_prefixes),
        'requirement_code', req.requirement_code,
        'requirement_title', req.title,
        'requirement_description', req.description,
        'requirement_type', req.requirement_type,
        'responsible_party', req.responsible_party,
        'checkpoint_code', req.checkpoint_code,
        'evidence_specification',
          req.evidence_specification,
        'source_url', rs.source_url,
        'source_locator', rv.source_locator,
        'legal_reference',
          coalesce(req.legal_reference, rv.legal_reference),
        'effective_from', rv.effective_from,
        'effective_until', rv.effective_until
      ),

      v_engine_version

    from public.regulatory_requirements req

    join public.regulatory_rules rr
      on rr.id = req.rule_id

    join public.regulation_versions rv
      on rv.id = rr.regulation_version_id

    join public.regulations r
      on r.id = rv.regulation_id

    join public.regulatory_sources rs
      on rs.id = rv.source_id

    where rs.active = true

      and rv.review_status <> 'superseded'

      and (
        rr.industry_code is null
        or rr.industry_code = v_product.industry_code
      )

      and (
        rr.origin_code is null
        or rr.origin_code = any(v_origin_scope)
      )

      and (
        rr.destination_code is null
        or rr.destination_code = any(v_destination_scope)
      )

      and (
        rr.trade_direction is null
        or rr.trade_direction = v_case.direction
      );

    get diagnostics v_count = row_count;

    if v_count = 0 then
      v_coverage := 'no_coverage';
    end if;

  end if;

  update public.assessment_runs
  set requirement_count = v_count,
      coverage_status = v_coverage
  where id = v_run_id;

  -- AUDIT EVENT

  insert into public.audit_events (
    organization_id,
    actor_id,
    event_type,
    entity_type,
    entity_id,
    event_data
  )
  values (
    p_organization_id,
    v_actor,
    'assessment.generated',
    'trade_case',
    p_trade_case_id,
    jsonb_build_object(
      'assessment_run_id', v_run_id,
      'engine_version', v_engine_version,
      'requirement_count', v_count,
      'coverage_status', v_coverage
    )
  );

  return jsonb_build_object(
    'assessment_run_id', v_run_id,
    'trade_case_id', p_trade_case_id,
    'engine_version', v_engine_version,
    'requirement_count', v_count,
    'coverage_status', v_coverage,
    'missing_inputs', v_missing_inputs,
    'legal_evaluation_enabled', false
  );

end;
$$;

-- RPC PERMISSIONS

revoke all on function
public.run_trade_assessment(uuid, uuid)
from public, anon, authenticated;

grant execute on function
public.run_trade_assessment(uuid, uuid)
to authenticated;

commit;
