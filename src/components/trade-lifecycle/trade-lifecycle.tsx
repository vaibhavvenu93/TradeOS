"use client";

import { useActionState, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Clock,
  AlertTriangle,
  ShieldCheck,
  CalendarDays,
  Save
} from "lucide-react";

import { updateCheckpoint } from "./actions";

export type Checkpoint = {
  id: string;
  checkpoint_code: string;
  sequence_number: number;
  title: string;
  description: string;
  responsible_party: string;
  status: string;
  due_date: string | null;
  notes: string | null;
  blocker_reason: string | null;
  completed_at: string | null;
  updated_at: string;
};

const statusLabels: Record<string, string> = {
  pending: "Pending",
  in_progress: "In progress",
  blocked: "Blocked",
  under_review: "Under review",
  completed: "Completed"
};

const statusColors: Record<string, string> = {
  pending: "text-slate-400",
  in_progress: "text-blue-400",
  blocked: "text-red-400",
  under_review: "text-amber-400",
  completed: "text-teal-400"
};

function StatusIcon({ status }: { status: string }) {
  const props = {
    size: 19,
    className: statusColors[status] ?? "text-slate-400"
  };

  if (status === "completed") return <CheckCircle2 {...props}/>;
  if (status === "blocked") return <AlertTriangle {...props}/>;
  if (status === "under_review") return <ShieldCheck {...props}/>;
  if (status === "in_progress") return <Clock {...props}/>;

  return <Circle {...props}/>;
}

function CheckpointEditor({
  organizationId,
  tradeCaseId,
  checkpoint,
  canEdit
}: {
  organizationId: string;
  tradeCaseId: string;
  checkpoint: Checkpoint;
  canEdit: boolean;
}) {
  const [status, setStatus] = useState(checkpoint.status);

  const action = updateCheckpoint.bind(
    null,
    organizationId,
    tradeCaseId,
    checkpoint.id
  );

  const [state, formAction, pending] = useActionState(
    action,
    { success: false, message: "" }
  );

  return (
    <section className="panel rounded-2xl p-6">
      <p className="mb-3 text-xs uppercase tracking-widest text-teal-400">
        Checkpoint {String(checkpoint.sequence_number).padStart(2, "0")}
      </p>

      <h2 className="text-2xl font-semibold">
        {checkpoint.title}
      </h2>

      <p className="muted mt-3 text-sm leading-relaxed">
        {checkpoint.description}
      </p>

      <div className="my-6 rounded-xl border border-[#243244] p-4">
        <p className="muted text-xs">Responsible party</p>
        <p className="mt-2 font-medium capitalize">
          {checkpoint.responsible_party}
        </p>
      </div>

      <form action={formAction} className="space-y-5">
        <fieldset disabled={!canEdit || pending} className="space-y-5">
          <label className="block">
            <span className="mb-2 block text-sm">Operational status</span>
            <select
              name="status"
              className="field w-full"
              value={status}
              onChange={e => setStatus(e.target.value)}
            >
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-sm">
              <CalendarDays size={15}/> Due date
            </span>
            <input
              type="date"
              name="due_date"
              className="field w-full"
              defaultValue={checkpoint.due_date ?? ""}
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm">Operational notes</span>
            <textarea
              name="notes"
              rows={5}
              maxLength={10000}
              className="field w-full resize-y"
              defaultValue={checkpoint.notes ?? ""}
              placeholder="Record progress, dependencies and evidence references..."
            />
          </label>

          {status === "blocked" && (
            <label className="block">
              <span className="mb-2 block text-sm text-red-400">
                Blocker reason
              </span>
              <textarea
                name="blocker_reason"
                rows={3}
                required
                maxLength={2000}
                className="field w-full"
                defaultValue={checkpoint.blocker_reason ?? ""}
                placeholder="What is preventing progress?"
              />
            </label>
          )}
        </fieldset>

        {canEdit && (
          <button
            type="submit"
            disabled={pending}
            className="btn-primary flex w-full items-center justify-center gap-2 disabled:opacity-50"
          >
            <Save size={17}/>
            {pending ? "Saving..." : "Save checkpoint"}
          </button>
        )}

        {!canEdit && (
          <p className="muted text-sm">Read-only access.</p>
        )}

        {state.message && (
          <p
            role="status"
            className={state.success ? "text-teal-400" : "text-red-400"}
          >
            {state.message}
          </p>
        )}
      </form>

      <p className="muted mt-6 border-t border-[#243244] pt-4 text-xs">
        Operational completion does not establish regulatory compliance
        or customs clearance.
      </p>
    </section>
  );
}

export default function TradeLifecycle({
  organizationId,
  tradeCaseId,
  checkpoints,
  canEdit
}: {
  organizationId: string;
  tradeCaseId: string;
  checkpoints: Checkpoint[];
  canEdit: boolean;
}) {
  const [selectedId, setSelectedId] = useState(
    checkpoints[0]?.id ?? ""
  );

  const selected =
    checkpoints.find(c => c.id === selectedId) ?? checkpoints[0];

  const total = checkpoints.length;
  const completed = checkpoints.filter(c => c.status === "completed").length;
  const blocked = checkpoints.filter(c => c.status === "blocked").length;
  const pending = checkpoints.filter(c => c.status === "pending").length;
  const progress = total ? Math.round(completed / total * 100) : 0;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Total checkpoints", value: total },
          { label: "Completed", value: completed },
          { label: "Pending", value: pending },
          { label: "Blocked", value: blocked }
        ].map(metric => (
          <div key={metric.label} className="panel rounded-2xl p-5">
            <p className="muted text-sm">{metric.label}</p>
            <p className="mt-3 text-3xl font-bold">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="panel rounded-2xl p-6">
        <div className="mb-4 flex justify-between">
          <h2 className="font-semibold">Execution progress</h2>
          <span className="font-bold text-teal-400">{progress}%</span>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-teal-400 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="muted mt-3 text-xs">
          {completed} of {total} operational checkpoints completed.
        </p>
      </div>

      {blocked > 0 && (
        <div className="rounded-xl border border-red-900 bg-red-950/20 p-5">
          <h2 className="flex items-center gap-2 font-semibold text-red-400">
            <AlertTriangle size={18}/> Active blockers
          </h2>

          {checkpoints.filter(c => c.status === "blocked").map(c => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className="mt-3 block w-full text-left text-sm"
            >
              <span className="font-medium">{c.title}: </span>
              <span className="muted">{c.blocker_reason}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_1fr]">
        <section className="panel rounded-2xl p-5">
          <h2 className="mb-6 text-xl font-semibold">
            Industrial trade lifecycle
          </h2>

          <div className="space-y-3">
            {checkpoints.map(c => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                aria-pressed={selected?.id === c.id}
                className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition ${
                  selected?.id === c.id
                    ? "border-teal-400 bg-teal-400/5"
                    : "border-[#243244] hover:border-slate-500"
                }`}
              >
                <StatusIcon status={c.status}/>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {String(c.sequence_number).padStart(2, "0")}. {c.title}
                  </p>
                  <p className="muted mt-1 text-xs capitalize">
                    {c.responsible_party}
                  </p>
                </div>

                <span className={`text-xs ${statusColors[c.status]}`}>
                  {statusLabels[c.status] ?? c.status}
                </span>
              </button>
            ))}

            {!total && (
              <p className="muted py-6 text-sm">
                No lifecycle checkpoints found.
              </p>
            )}
          </div>
        </section>

        {selected && (
          <CheckpointEditor
            key={selected.id}
            organizationId={organizationId}
            tradeCaseId={tradeCaseId}
            checkpoint={selected}
            canEdit={canEdit}
          />
        )}
      </div>
    </div>
  );
}
