"use client";

import { useActionState } from "react";
import { Plus, Ship } from "lucide-react";
import { createTradeCase } from "./actions";

type Props = {
  organizationId: string;
  products: { id: string; name: string }[];
  countries: { code: string; name: string }[];
  defaultDirection: string;
  countryCode: string;
};

export default function TradeCaseForm({
  organizationId,
  products,
  countries,
  defaultDirection,
  countryCode
}: Props) {
  const action = createTradeCase.bind(null, organizationId);

  const [state, formAction, pending] = useActionState(action, {
    success: false,
    message: ""
  });

  const field =
    "w-full rounded-xl border border-[#243244] bg-[#0b111b] px-4 py-3 text-slate-100 outline-none focus:border-teal-400";

  return (
    <section className="panel rounded-2xl p-6 md:p-8">
      <div className="mb-8 flex items-center gap-4">
        <Ship className="text-teal-400" size={28}/>
        <div>
          <h2 className="text-xl font-semibold">
            Create trade case
          </h2>
          <p className="muted text-sm">
            Register a new cross-border transaction.
          </p>
        </div>
      </div>

      {products.length === 0 ? (
        <p className="text-amber-300">
          Register an industrial product before creating a trade case.
        </p>
      ) : (
        <form action={formAction} className="space-y-6">
          <label className="block space-y-2">
            <span>Transaction title</span>
            <input
              name="title"
              className={field}
              placeholder="Steel coil shipment to Germany"
              required
              maxLength={200}
            />
          </label>

          <div className="grid gap-5 md:grid-cols-2">
            <label className="space-y-2">
              <span>Trade direction</span>
              <select
                name="direction"
                className={field}
                defaultValue={defaultDirection}
              >
                <option value="export">Export</option>
                <option value="import">Import</option>
              </select>
            </label>

            <label className="space-y-2">
              <span>Industrial product</span>
              <select name="product_id" className={field} required>
                <option value="">Select product</option>
                {products.map(product => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span>Origin country</span>
              <select
                name="origin_code"
                className={field}
                defaultValue={defaultDirection === "export" ? countryCode : ""}
                required
              >
                <option value="">Select origin</option>
                {countries.map(country => (
                  <option key={country.code} value={country.code}>
                    {country.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span>Destination country</span>
              <select
                name="destination_code"
                className={field}
                defaultValue={defaultDirection === "import" ? countryCode : ""}
                required
              >
                <option value="">Select destination</option>
                {countries.map(country => (
                  <option key={country.code} value={country.code}>
                    {country.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span>Counterparty</span>
              <input name="counterparty_name" className={field}
                placeholder="Buyer or supplier legal name"/>
            </label>

            <label className="space-y-2">
              <span>Quantity (metric tonnes)</span>
              <input name="quantity_tonnes" type="number"
                min="0.001" step="any" className={field} required/>
            </label>

            <label className="space-y-2">
              <span>Contract value</span>
              <input name="contract_value" type="number"
                min="0" step="any" className={field} required/>
            </label>

            <label className="space-y-2">
              <span>Currency</span>
              <select name="currency" className={field}>
                {["EUR","USD","GBP","INR","AED","JPY"].map(code => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span>Incoterm</span>
              <select name="incoterm" className={field}>
                <option value="">Not agreed</option>
                {["EXW","FCA","CPT","CIP","DAP","DPU","DDP",
                  "FAS","FOB","CFR","CIF"].map(term => (
                  <option key={term}>{term}</option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span>Expected shipment date</span>
              <input name="expected_shipment_date"
                type="date" className={field}/>
            </label>
          </div>

          {state.message && (
            <p
              role="status"
              className={state.success ? "text-teal-400" : "text-red-400"}
            >
              {state.message}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="btn-primary flex items-center gap-2 disabled:opacity-50"
          >
            <Plus size={18}/>
            {pending ? "Creating..." : "Create trade case"}
          </button>
        </form>
      )}
    </section>
  );
}
