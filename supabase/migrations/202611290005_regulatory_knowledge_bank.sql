begin;

-- TRADEOS MIGRATION 005
-- India-EU steel regulatory knowledge bank
-- Research records only. Not verified legal determinations.

insert into public.regulatory_sources (
  jurisdiction_code,
  name,
  authority_name,
  source_url,
  source_type
)
values
(
  'IN',
  'DGFT',
  'Directorate General of Foreign Trade',
  'https://dgft.gov.in/',
  'government_portal'
),
(
  'IN',
  'CBIC',
  'Central Board of Indirect Taxes and Customs',
  'https://www.cbic.gov.in/',
  'government_portal'
),
(
  'IN',
  'ICEGATE',
  'Indian Customs',
  'https://www.icegate.gov.in/',
  'government_portal'
),
(
  'EU',
  'EUR-Lex',
  'European Union',
  'https://eur-lex.europa.eu/',
  'legislation'
),
(
  'EU',
  'CBAM Legislation and Guidance',
  'European Commission',
  'https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism/cbam-legislation-and-guidance_en',
  'official_guidance'
),
(
  'EU',
  'TARIC',
  'European Commission',
  'https://ec.europa.eu/taxation_customs/dds2/taric/',
  'customs_database'
),
(
  'EU',
  'Access2Markets',
  'European Commission',
  'https://trade.ec.europa.eu/access-to-markets/en/home',
  'government_portal'
),
(
  'DE',
  'German Customs',
  'German Customs Administration',
  'https://www.zoll.de/',
  'government_portal'
);

-- REGULATORY DOMAINS

insert into public.regulations (
  jurisdiction_code,
  code,
  name,
  description,
  regulation_category
)
values
(
  'IN', 'IN-IEC',
  'Importer Exporter Code',
  'Exporter registration and applicable exceptions.',
  'registration'
),
(
  'IN', 'IN-ITC-HS',
  'Indian Export Classification',
  'Indian eight-digit export classification.',
  'customs'
),
(
  'IN', 'IN-EXPORT-POLICY',
  'Indian Export Policy',
  'Product-specific export restrictions and conditions.',
  'market_access'
),
(
  'IN', 'IN-EXPORT-DOCS',
  'Indian Export Documentation',
  'Customs declarations and supporting documents.',
  'documentation'
),
(
  'EU', 'EU-EORI',
  'Economic Operators Registration',
  'Customs operator identification requirements.',
  'registration'
),
(
  'EU', 'EU-CN-TARIC',
  'EU Customs Classification',
  'Combined Nomenclature and TARIC classification.',
  'customs'
),
(
  'EU', 'EU-CBAM',
  'Carbon Border Adjustment Mechanism',
  'CBAM applicability and declarant obligations.',
  'carbon'
),
(
  'EU', 'EU-CBAM-EMISSIONS',
  'Embedded Emissions Evidence',
  'CBAM emissions determination and evidence.',
  'carbon'
),
(
  'EU', 'EU-STEEL-MEASURES',
  'Steel Trade Measures',
  'Safeguards, quotas and product-specific trade remedies.',
  'trade_remedy'
),
(
  'EU', 'EU-PRODUCT-CONFORMITY',
  'Industrial Product Conformity',
  'Product-specific technical and conformity requirements.',
  'product_standard'
),
(
  'EU', 'EU-CUSTOMS-VALUATION',
  'EU Customs Valuation',
  'Determination of customs value and applicable adjustments.',
  'customs'
),
(
  'DE', 'DE-IMPORT-TAX',
  'Import Duties and VAT',
  'Transaction-specific import duty and VAT assessment.',
  'tax'
);

-- INITIAL DRAFT VERSIONS

insert into public.regulation_versions (
  regulation_id,
  source_id,
  version_number,
  legal_reference,
  summary,
  review_status
)
select
  r.id,
  s.id,
  1,
  m.legal_reference,
  r.description,
  'draft'
from (
  values
    ('IN-IEC', 'DGFT',
      'Foreign Trade Policy - registration provisions'),
    ('IN-ITC-HS', 'DGFT',
      'ITC(HS) Schedule II'),
    ('IN-EXPORT-POLICY', 'DGFT',
      'Foreign Trade Policy and applicable notifications'),
    ('IN-EXPORT-DOCS', 'ICEGATE',
      'Indian customs legislation and procedures'),
    ('EU-EORI', 'EUR-Lex',
      'Union Customs Code - Article 9'),
    ('EU-CN-TARIC', 'TARIC',
      'Combined Nomenclature and TARIC measures'),
    ('EU-CBAM', 'CBAM Legislation and Guidance',
      'Regulation (EU) 2023/956, as amended'),
    ('EU-CBAM-EMISSIONS', 'CBAM Legislation and Guidance',
      'Regulation (EU) 2023/956 and applicable acts'),
    ('EU-STEEL-MEASURES', 'TARIC',
      'Applicable steel trade measures'),
    ('EU-PRODUCT-CONFORMITY', 'Access2Markets',
      'Applicable product-specific legislation'),
    ('EU-CUSTOMS-VALUATION', 'EUR-Lex',
      'Regulation (EU) No 952/2013'),
    ('DE-IMPORT-TAX', 'German Customs',
      'Applicable EU tariff and German tax legislation')
) as m(regulation_code, source_name, legal_reference)
join public.regulations r
  on r.code = m.regulation_code
join public.regulatory_sources s
  on s.name = m.source_name;

-- DRAFT APPLICABILITY RULES
-- The NULL trade direction allows both perspectives.
-- Destination EU includes member states only when
-- explicitly resolved by the future evaluation engine.

insert into public.regulatory_rules (
  regulation_version_id,
  rule_code,
  title,
  description,
  industry_code,
  origin_code,
  destination_code,
  applicability_conditions,
  active
)
select
  v.id,
  r.code || '-SCOPE-001',
  r.name || ' scope assessment',
  'Determine applicability using verified legal conditions.',
  'steel',
  'IN',
  case
    when r.jurisdiction_code = 'DE' then 'DE'
    else 'EU'
  end,
  jsonb_build_object(
    'schema_version', 1,
    'evaluation_mode', 'manual_review',
    'requires_verified_legal_scope', true
  ),
  false
from public.regulations r
join public.regulation_versions v
  on v.regulation_id = r.id
where v.version_number = 1
and r.code in (
  'IN-IEC',
  'IN-ITC-HS',
  'IN-EXPORT-POLICY',
  'IN-EXPORT-DOCS',
  'EU-EORI',
  'EU-CN-TARIC',
  'EU-CBAM',
  'EU-CBAM-EMISSIONS',
  'EU-STEEL-MEASURES',
  'EU-PRODUCT-CONFORMITY',
  'EU-CUSTOMS-VALUATION',
  'DE-IMPORT-TAX'
);

-- REQUIREMENT AND EVIDENCE TEMPLATES
-- Evidence types describe review inputs, not universal
-- mandatory documents or confirmed legal obligations.

insert into public.regulatory_requirements (
  rule_id,
  requirement_code,
  title,
  description,
  responsible_party,
  checkpoint_code,
  requirement_type,
  evidence_specification,
  severity
)
select
  rr.id,
  m.requirement_code,
  m.title,
  m.description,
  m.responsible_party,
  m.checkpoint_code,
  m.requirement_type,
  jsonb_build_object(
    'candidate_evidence_type', m.evidence_type,
    'mandatory_status', 'undetermined',
    'manual_review_required', true
  ),
  'review'
from (
  values
  (
    'IN-IEC', 'IEC-SCOPE',
    'Review IEC applicability',
    'Establish whether IEC registration is required.',
    'exporter', 'export_readiness',
    'registration', 'iec_registration'
  ),
  (
    'IN-ITC-HS', 'IN-HS-REVIEW',
    'Review Indian customs classification',
    'Determine the appropriate eight-digit ITC-HS code.',
    'exporter', 'classification',
    'verification', 'technical_specification'
  ),
  (
    'IN-EXPORT-POLICY', 'IN-POLICY-REVIEW',
    'Review export policy',
    'Check current restrictions and policy conditions.',
    'exporter', 'market_eligibility',
    'manual_review', 'export_policy_record'
  ),
  (
    'IN-EXPORT-POLICY', 'IN-LICENSE-REVIEW',
    'Review export authorization',
    'Determine whether a licence or permission is needed.',
    'exporter', 'export_readiness',
    'authorization', 'export_authorization'
  ),
  (
    'IN-EXPORT-DOCS', 'IN-INVOICE',
    'Commercial invoice review',
    'Review invoice details against the transaction.',
    'exporter', 'export_readiness',
    'document', 'commercial_invoice'
  ),
  (
    'IN-EXPORT-DOCS', 'IN-PACKING',
    'Packing information review',
    'Reconcile shipment quantities and package details.',
    'exporter', 'export_readiness',
    'document', 'packing_list'
  ),
  (
    'IN-EXPORT-DOCS', 'IN-SHIPPING-BILL',
    'Shipping bill review',
    'Review the applicable customs declaration.',
    'exporter', 'export_clearance',
    'declaration', 'shipping_bill'
  ),
  (
    'EU-EORI', 'EU-EORI-REVIEW',
    'Review EORI registration',
    'Determine registration requirements for the operator.',
    'importer', 'pre_arrival',
    'registration', 'eori_registration'
  ),
  (
    'EU-CN-TARIC', 'EU-CN-REVIEW',
    'Review Combined Nomenclature classification',
    'Determine the appropriate EU customs code.',
    'importer', 'classification',
    'verification', 'technical_specification'
  ),
  (
    'EU-CN-TARIC', 'EU-TARIC-REVIEW',
    'Review TARIC measures',
    'Identify current product and origin-specific measures.',
    'importer', 'market_eligibility',
    'manual_review', 'taric_measure_record'
  ),
  (
    'EU-CBAM', 'CBAM-SCOPE',
    'Determine CBAM product scope',
    'Review classification against applicable legal scope.',
    'importer', 'market_eligibility',
    'manual_review', 'classification_record'
  ),
  (
    'EU-CBAM', 'CBAM-THRESHOLD',
    'Review importer threshold and exemptions',
    'Evaluate qualifying imports and applicable exceptions.',
    'importer', 'pre_arrival',
    'calculation', 'annual_import_register'
  ),
  (
    'EU-CBAM', 'CBAM-AUTHORIZATION',
    'Review declarant authorization',
    'Determine and verify applicable authorization status.',
    'importer', 'pre_arrival',
    'authorization', 'cbam_authorization'
  ),
  (
    'EU-CBAM', 'CBAM-REPORTING',
    'Review CBAM reporting obligations',
    'Determine applicable declaration and certificate duties.',
    'importer', 'post_trade',
    'reporting', 'cbam_declaration_record'
  ),
  (
    'EU-CBAM-EMISSIONS', 'CBAM-INSTALLATION',
    'Manufacturing installation evidence',
    'Establish installation identity and production process.',
    'manufacturer', 'manufacturing',
    'document', 'installation_profile'
  ),
  (
    'EU-CBAM-EMISSIONS', 'CBAM-EMISSIONS',
    'Embedded emissions determination',
    'Review actual or permitted default emissions inputs.',
    'shared', 'manufacturing',
    'calculation', 'emissions_data'
  ),
  (
    'EU-CBAM-EMISSIONS', 'CBAM-VERIFICATION',
    'Review emissions verification',
    'Determine applicable independent verification needs.',
    'importer', 'pre_arrival',
    'verification', 'emissions_verification_record'
  ),
  (
    'EU-STEEL-MEASURES', 'STEEL-QUOTA',
    'Review steel market access measures',
    'Check applicable quota or safeguard conditions.',
    'importer', 'market_eligibility',
    'manual_review', 'quota_measure_record'
  ),
  (
    'EU-STEEL-MEASURES', 'STEEL-REMEDIES',
    'Review trade remedies',
    'Check applicable product and origin-specific remedies.',
    'importer', 'market_eligibility',
    'manual_review', 'trade_remedy_record'
  ),
  (
    'EU-PRODUCT-CONFORMITY', 'PRODUCT-SCOPE',
    'Review technical conformity',
    'Determine applicable product standards and evidence.',
    'manufacturer', 'qualification',
    'verification', 'technical_conformity_record'
  ),
  (
    'EU-CUSTOMS-VALUATION', 'CUSTOMS-VALUE',
    'Review customs valuation',
    'Evaluate transaction value and relevant adjustments.',
    'importer', 'pre_arrival',
    'calculation', 'valuation_worksheet'
  ),
  (
    'DE-IMPORT-TAX', 'IMPORT-TAX',
    'Calculate import duties and VAT',
    'Determine applicable rates and taxable amounts.',
    'importer', 'import_clearance',
    'calculation', 'import_tax_worksheet'
  )
) as m(
  regulation_code,
  requirement_code,
  title,
  description,
  responsible_party,
  checkpoint_code,
  requirement_type,
  evidence_type
)
join public.regulations r
  on r.code = m.regulation_code
join public.regulation_versions v
  on v.regulation_id = r.id
  and v.version_number = 1
join public.regulatory_rules rr
  on rr.regulation_version_id = v.id
  and rr.rule_code = r.code || '-SCOPE-001';

commit;
