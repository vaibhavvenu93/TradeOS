"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type TradeActionState = {
  success: boolean;
  message: string;
};

export async function createTradeCase(
  organizationId: string,
  _previousState: TradeActionState,
  formData: FormData
): Promise<TradeActionState> {
  const fail = (message: string) => ({
    success: false,
    message
  });

  const supabase = await createClient();

  const { data: { user }, error: authError } =
    await supabase.auth.getUser();

  if (authError || !user) {
    return fail("Please sign in again.");
  }

  const { data: membership, error: membershipError } =
    await supabase
      .from("organization_members")
      .select("role")
      .eq("organization_id", organizationId)
      .eq("user_id", user.id)
      .maybeSingle();

  if (
    membershipError ||
    !membership ||
    !["owner", "admin", "operator"].includes(membership.role)
  ) {
    return fail("You do not have permission to create trade cases.");
  }

  const read = (key: string) =>
    String(formData.get(key) ?? "").trim();

  const title = read("title");
  const direction = read("direction");
  const origin = read("origin_code");
  const destination = read("destination_code");
  const productId = read("product_id");
  const counterparty = read("counterparty_name");
  const quantityRaw = read("quantity_tonnes");
  const valueRaw = read("contract_value");
  const quantity = Number(quantityRaw);
  const value = Number(valueRaw);
  const currency = read("currency");
  const incoterm = read("incoterm");
  const shipmentDate = read("expected_shipment_date");

  if (!title || title.length > 200) {
    return fail("Enter a valid transaction title.");
  }

  if (!["export", "import"].includes(direction)) {
    return fail("Invalid trade direction.");
  }

  if (!origin || !destination || origin === destination) {
    return fail("Select two different countries.");
  }

  if (!productId) {
    return fail("Select an industrial product.");
  }

  if (!quantityRaw || !Number.isFinite(quantity) || quantity <= 0) {
    return fail("Quantity must be greater than zero.");
  }

  if (!valueRaw || !Number.isFinite(value) || value < 0) {
    return fail("Enter a valid contract value.");
  }

  if (!["EUR", "USD", "GBP", "INR", "AED", "JPY"].includes(currency)) {
    return fail("Invalid currency.");
  }

  if (
    incoterm &&
    !["EXW","FCA","CPT","CIP","DAP","DPU","DDP",
      "FAS","FOB","CFR","CIF"].includes(incoterm)
  ) {
    return fail("Invalid Incoterm.");
  }

  const [product, countries] = await Promise.all([
    supabase
      .from("products")
      .select("id")
      .eq("id", productId)
      .eq("organization_id", organizationId)
      .maybeSingle(),

    supabase
      .from("jurisdictions")
      .select("code")
      .in("code", [origin, destination])
      .eq("jurisdiction_type", "country")
      .eq("active", true)
  ]);

  if (product.error || !product.data) {
    return fail("Product does not belong to this organisation.");
  }

  if (countries.error || countries.data?.length !== 2) {
    return fail("Invalid origin or destination country.");
  }

  const reference =
    "TRD-" + crypto.randomUUID().replaceAll("-", "").toUpperCase();

  const { error } = await supabase
    .from("trade_cases")
    .insert({
      organization_id: organizationId,
      product_id: productId,
      direction,
      reference,
      title,
      origin_code: origin,
      destination_code: destination,
      counterparty_name: counterparty || null,
      quantity_tonnes: quantity,
      contract_value: value,
      currency,
      incoterm: incoterm || null,
      expected_shipment_date: shipmentDate || null,
      status: "draft",
      created_by: user.id
    });

  if (error) {
    console.error("Trade creation failed:", error.code);
    return fail("Unable to save the transaction. Check the supplied details.");
  }

  revalidatePath(`/workspace/${organizationId}/trade-cases`);
  revalidatePath(`/workspace/${organizationId}`);

  return {
    success: true,
    message: "Trade case created successfully."
  };
}
