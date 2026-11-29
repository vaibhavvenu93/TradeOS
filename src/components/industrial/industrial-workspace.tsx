"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  Building2, Factory, Package, Plus,
  Save, ArrowLeft, Pencil, ShieldCheck
} from "lucide-react";

type RecordData = Record<string, unknown>;

type Props = {
  organizationId: string;
  module: string;
  organization: RecordData;
  role: string;
  countries: RecordData[];
  industries: RecordData[];
  installations: RecordData[];
  products: RecordData[];
  registrations: RecordData[];
};

type Field = {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
};

const text = (value: unknown) =>
  value === null || value === undefined ? "" : String(value);

export default function IndustrialWorkspace(props: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<RecordData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canEdit = ["owner", "admin", "operator"].includes(props.role);
  const company = props.module === "company";
  const manufacturing = props.module === "manufacturing";

  const title = company
    ? "Company Identity"
    : manufacturing
      ? "Manufacturing"
      : "Product Catalogue";

  const Icon = company ? Building2 : manufacturing ? Factory : Package;

  const countryOptions = props.countries.map(c => ({
    value: text(c.code),
    label: text(c.name)
  }));

  const industryOptions = props.industries.map(c => ({
    value: text(c.code),
    label: text(c.name)
  }));

  const companyFields: Field[] = [
    { key: "name", label: "Organisation name", required: true },
    { key: "legal_name", label: "Legal entity name" },
    { key: "registration_number", label: "Primary company registration" },
    { key: "website", label: "Company website", type: "url" },
    { key: "business_email", label: "Business email", type: "email" },
    { key: "registered_address", label: "Registered address" },
    { key: "business_description", label: "Business description", type: "textarea" }
  ];

  const registrationFields: Field[] = [
    {
      key: "registration_type",
      label: "Registration type",
      required: true,
      options: ["IEC", "GSTIN", "PAN", "CIN", "EORI", "VAT", "LEI", "OTHER"]
        .map(v => ({ value: v, label: v }))
    },
    { key: "registration_number", label: "Registration number", required: true },
    { key: "issuing_country", label: "Issuing country", required: true, options: countryOptions },
    { key: "issuing_authority", label: "Issuing authority" },
    { key: "issued_on", label: "Issue date", type: "date" },
    { key: "expires_on", label: "Expiry date", type: "date" }
  ];

  const installationFields: Field[] = [
    { key: "name", label: "Installation name", required: true },
    { key: "operator_name", label: "Facility operator" },
    { key: "country_code", label: "Country", required: true, options: countryOptions },
    { key: "city", label: "City" },
    { key: "address", label: "Facility address" },
    { key: "industry_code", label: "Industry", required: true, options: industryOptions },
    {
      key: "ownership_type",
      label: "Ownership",
      required: true,
      options: [
        { value: "owned", label: "Owned facility" },
        { value: "contract", label: "Contract manufacturing" },
        { value: "supplier", label: "Supplier facility" },
        { value: "unknown", label: "Unknown" }
      ]
    },
    {
      key: "production_route",
      label: "Production route",
      options: [
        "BF-BOF", "EAF", "DRI-EAF", "Induction furnace",
        "Rolling only", "Primary aluminium",
        "Secondary aluminium", "Battery cell manufacturing",
        "Other", "Unknown"
      ].map(v => ({ value: v, label: v }))
    },
    {
      key: "annual_capacity_tonnes",
      label: "Annual capacity (tonnes)",
      type: "number"
    }
  ];

  const productFields: Field[] = [
    { key: "name", label: "Product name", required: true },
    { key: "internal_sku", label: "Internal SKU" },
    { key: "industry_code", label: "Industry", required: true, options: industryOptions },
    {
      key: "installation_id",
      label: "Manufacturing installation",
      options: props.installations.map(i => ({
        value: text(i.id),
        label: text(i.name)
      }))
    },
    { key: "product_form", label: "Product form" },
    { key: "material_grade", label: "Material grade" },
    { key: "material_standard", label: "Material standard" },
    { key: "hs_code_candidate", label: "Candidate HS code" },
    { key: "thickness_mm", label: "Thickness (mm)", type: "number" },
    { key: "width_mm", label: "Width (mm)", type: "number" },
    { key: "length_mm", label: "Length (mm)", type: "number" },
    { key: "composition_notes", label: "Chemical composition / material notes", type: "textarea" },
    { key: "description", label: "Product description", type: "textarea" }
  ];

  function renderFields(fields: Field[], values: RecordData = {}) {
    return (
      <div className="grid md:grid-cols-2 gap-5">
        {fields.map(f => (
          <label key={f.key} className="block text-sm">
            <span className="block mb-2 muted">
              {f.label}{f.required ? " *" : ""}
            </span>

            {f.options ? (
              <select
                name={f.key}
                defaultValue={text(values[f.key])}
                required={f.required}
                className="field w-full"
                disabled={!canEdit || busy}
              >
                <option value="">Select...</option>
                {f.options.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea
                name={f.key}
                defaultValue={text(values[f.key])}
                className="field w-full min-h-24"
                disabled={!canEdit || busy}
              />
            ) : (
              <input
                name={f.key}
                type={f.type || "text"}
                required={f.required}
                defaultValue={text(values[f.key])}
                min={f.type === "number" ? 0 : undefined}
                step={f.type === "number" ? "any" : undefined}
                className="field w-full"
                disabled={!canEdit || busy}
              />
            )}
          </label>
        ))}
      </div>
    );
  }

  async function save(
    event: FormEvent<HTMLFormElement>,
    kind: "company" | "registration" | "installation" | "product"
  ) {
    event.preventDefault();
    if (!canEdit || busy) return;

    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const supabase = createClient();
      const fields = kind === "company" ? companyFields
        : kind === "registration" ? registrationFields
        : kind === "installation" ? installationFields
        : productFields;

      const payload: RecordData = {};

      for (const field of fields) {
        const value = text(form.get(field.key)).trim();

        if (field.required && !value) {
          throw new Error(`${field.label} is required.`);
        }

        payload[field.key] = value
          ? field.type === "number" ? Number(value) : value
          : null;
      }

      if (kind === "product") {
        const hs = text(payload.hs_code_candidate);

        if (hs && !/^\d{4,10}$/.test(hs)) {
          throw new Error("Candidate HS code must contain 4 to 10 digits.");
        }

        const installation = props.installations.find(
          i => i.id === payload.installation_id
        );

        if (installation && installation.industry_code &&
            installation.industry_code !== payload.industry_code) {
          throw new Error("Product and installation industries must match.");
        }

        const specifications: RecordData = {
          ...(editing?.specifications as RecordData || {})
        };

        for (const key of [
          "thickness_mm", "width_mm", "length_mm", "composition_notes"
        ]) {
          specifications[key] = payload[key];
          delete payload[key];
        }

        payload.specifications = specifications;
      }

      const table = kind === "company" ? "organizations"
        : kind === "registration" ? "organization_registrations"
        : kind === "installation" ? "installations"
        : "products";

      if (kind === "company") {
        const { error: dbError } = await supabase
          .from(table)
          .update(payload)
          .eq("id", props.organizationId)
          .select("id")
          .single();

        if (dbError) throw dbError;

      } else if (editing?.id && kind !== "registration") {
        const { error: dbError } = await supabase
          .from(table)
          .update(payload)
          .eq("id", text(editing.id))
          .eq("organization_id", props.organizationId)
          .select("id")
          .single();

        if (dbError) throw dbError;

      } else {
        const { error: dbError } = await supabase
          .from(table)
          .insert({
            ...payload,
            organization_id: props.organizationId
          })
          .select("id")
          .single();

        if (dbError) throw dbError;
      }

      setSuccess("Record saved successfully.");
      setEditing(null);
      router.refresh();

    } catch (err) {
      setError(
        err && typeof err === "object" && "message" in err
          ? String(err.message)
          : "Unable to save record."
      );
    } finally {
      setBusy(false);
    }
  }

  const records = company
    ? props.registrations
    : manufacturing
      ? props.installations
      : props.products;

  const base = `/workspace/${props.organizationId}`;

  return (
    <div className="max-w-7xl mx-auto p-5 md:p-10">
      <Link href={base} className="inline-flex items-center gap-2 muted text-sm mb-8">
        <ArrowLeft size={16}/> Mission Control
      </Link>

      <header className="flex flex-wrap items-center justify-between gap-5 mb-8">
        <div>
          <p className="accent text-xs tracking-widest uppercase">
            {text(props.organization.name)} / Industrial identity
          </p>
          <h1 className="text-3xl md:text-4xl font-bold mt-3 flex items-center gap-3">
            <Icon className="accent" size={32}/>
            {title}
          </h1>
          <p className="muted mt-3">
            Organisation-scoped industrial records and evidence foundations.
          </p>
        </div>

        <span className="panel px-4 py-2 text-sm capitalize">{props.role}</span>
      </header>

      <nav className="flex flex-wrap gap-3 mb-8">
        {[
          ["company", "Company Identity"],
          ["manufacturing", "Manufacturing"],
          ["products", "Product Catalogue"]
        ].map(([path, label]) => (
          <Link
            key={path}
            href={`${base}/${path}`}
            className={props.module === path ? "btn-primary" : "btn-secondary"}
          >
            {label}
          </Link>
        ))}
      </nav>

      {!canEdit && (
        <p className="panel p-4 muted mb-5">You have read-only access.</p>
      )}

      {error && <p role="alert" className="text-red-400 panel p-4 mb-5">{error}</p>}
      {success && <p role="status" className="accent panel p-4 mb-5">{success}</p>}

      {company && (
        <section className="panel p-6 mb-8">
          <h2 className="text-xl font-bold mb-6">Legal and business profile</h2>
          <form
            key={text(props.organization.updated_at)}
            onSubmit={e => save(e, "company")}
          >
            {renderFields(companyFields, props.organization)}
            {canEdit && (
              <button disabled={busy} className="btn-primary mt-6 inline-flex items-center gap-2">
                <Save size={17}/> {busy ? "Saving..." : "Save company identity"}
              </button>
            )}
          </form>
        </section>
      )}

      <section className="panel p-6 mb-8">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold">
              {company ? "Business registrations" : manufacturing ? "Registered facilities" : "Industrial products"}
            </h2>
            <p className="muted text-sm mt-2">{records.length} records</p>
          </div>

          {canEdit && (
            <button
              className="btn-primary inline-flex items-center gap-2"
              onClick={() => {
                setError("");
                setSuccess("");
                setEditing(company
                  ? { issuing_country: props.organization.country_code }
                  : manufacturing
                    ? { country_code: props.organization.country_code, ownership_type: "unknown" }
                    : {});
              }}
            >
              <Plus size={17}/> Add {company ? "registration" : manufacturing ? "facility" : "product"}
            </button>
          )}
        </div>

        {editing && canEdit && (
          <form
            key={text(editing.id) || "new"}
            className="border border-[#243244] rounded-xl p-5 mb-8"
            onSubmit={e => save(e, company ? "registration" : manufacturing ? "installation" : "product")}
          >
            <h3 className="font-bold mb-5">
              {editing.id ? "Edit record" : "Create record"}
            </h3>

            {renderFields(
              company ? registrationFields : manufacturing ? installationFields : productFields,
              {
                ...editing,
                ...(editing.specifications as RecordData || {})
              }
            )}

            <div className="flex gap-3 mt-6">
              <button disabled={busy} className="btn-primary">
                {busy ? "Saving..." : "Save record"}
              </button>
              <button type="button" disabled={busy} className="btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {!records.length ? (
          <div className="border border-dashed border-[#243244] rounded-xl p-10 text-center">
            <Icon size={32} className="accent mx-auto mb-4"/>
            <p className="font-medium">No records yet</p>
            <p className="muted text-sm mt-2">
              Add your first record to build your industrial identity.
            </p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-4">
            {records.map(record => (
              <article key={text(record.id)} className="border border-[#243244] rounded-xl p-5">
                <div className="flex justify-between items-start gap-3">
                  <h3 className="font-bold">
                    {text(company ? record.registration_type : record.name)}
                  </h3>

                  {!company && canEdit && (
                    <button
                      aria-label="Edit record"
                      className="muted"
                      onClick={() => setEditing(record)}
                    >
                      <Pencil size={17}/>
                    </button>
                  )}
                </div>

                <div className="space-y-3 mt-5 text-sm">
                  {(company
                    ? [
                        ["Registration number", record.registration_number],
                        ["Country", record.issuing_country],
                        ["Verification", record.verification_status]
                      ]
                    : manufacturing
                      ? [
                          ["Operator", record.operator_name],
                          ["Country", record.country_code],
                          ["Industry", record.industry_code],
                          ["Ownership", record.ownership_type],
                          ["Production route", record.production_route],
                          ["Annual capacity (t)", record.annual_capacity_tonnes]
                        ]
                      : [
                          ["Industry", record.industry_code],
                          ["Material grade", record.material_grade],
                          ["Standard", record.material_standard],
                          ["Candidate HS code", record.hs_code_candidate],
                          ["Classification", record.classification_status],
                          ["Installation", props.installations.find(i => i.id === record.installation_id)?.name]
                        ]
                  ).map(([label, value]) => (
                    <div key={text(label)} className="flex justify-between gap-4 border-b border-[#243244] pb-2">
                      <span className="muted">{text(label)}</span>
                      <span className="text-right">{text(value) || "Not recorded"}</span>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel p-5 flex gap-3 items-start">
        <ShieldCheck size={22} className="accent shrink-0"/>
        <div>
          <p className="font-medium">Evidence and verification</p>
          <p className="muted text-sm mt-2">
            Recorded information is not independently verified.
            Candidate classifications are not customs determinations.
          </p>
        </div>
      </section>
    </div>
  );
}
