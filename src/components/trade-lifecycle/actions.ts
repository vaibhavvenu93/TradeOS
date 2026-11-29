"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type CheckpointActionState = {
  success: boolean;
  message: string;
};

export async function updateCheckpoint(
  organizationId: string,
  tradeCaseId: string,
  checkpointId: string,
  _previousState: CheckpointActionState,
  formData: FormData
): Promise<CheckpointActionState> {
  const fail = (message: string) => ({
    success: false,
    message
  });

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (![organizationId, tradeCaseId, checkpointId]
    .every(id => uuidPattern.test(id))) {
    return fail("Invalid checkpoint reference.");
  }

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
    return fail("You do not have permission to edit checkpoints.");
  }

  const read = (key: string) =>
    String(formData.get(key) ?? "").trim();

  const status = read("status");
  const notes = read("notes");
  const blockerReason = read("blocker_reason");
  const dueDate = read("due_date");

  if (![
    "pending",
    "in_progress",
    "blocked",
    "under_review",
    "completed"
  ].includes(status)) {
    return fail("Invalid checkpoint status.");
  }

  if (status === "blocked" && !blockerReason) {
    return fail("Enter the reason this checkpoint is blocked.");
  }

  if (notes.length > 10000 || blockerReason.length > 2000) {
    return fail("The supplied notes are too long.");
  }

  if (dueDate) {
    const parsed = new Date(dueDate + "T00:00:00Z");

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== dueDate
    ) {
      return fail("Enter a valid due date.");
    }
  }

  const { data, error } = await supabase
    .from("trade_checkpoints")
    .update({
      status,
      notes: notes || null,
      due_date: dueDate || null,
      blocker_reason:
        status === "blocked" ? blockerReason : null
    })
    .eq("id", checkpointId)
    .eq("trade_case_id", tradeCaseId)
    .eq("organization_id", organizationId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    console.error("Checkpoint update failed:", error?.code);
    return fail("Unable to update this checkpoint.");
  }

  revalidatePath(
    `/workspace/${organizationId}/trade-cases/${tradeCaseId}`
  );

  revalidatePath(
    `/workspace/${organizationId}/trade-cases`
  );

  revalidatePath(`/workspace/${organizationId}`);

  return {
    success: true,
    message: "Checkpoint updated successfully."
  };
}
