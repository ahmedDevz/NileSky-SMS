import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  History,
  ListChecks,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { ErrorState, InlineAlert, LoadingBlock, PageHeader, Progress } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { errorMessage, formatDate, formatDateTime, humanize } from "@/lib/utils";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children}</dd>
    </div>
  );
}

export function ActionDetailPage() {
  const { id } = useParams();
  const actionId = Number(id);
  const { hasPermission, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const actionQuery = useQuery({
    queryKey: ["action", actionId],
    queryFn: () => api.actions.get(actionId),
    enabled: Number.isFinite(actionId),
  });
  const historyQuery = useQuery({
    queryKey: ["audit-log", "safety_action", actionId],
    queryFn: () => api.auditLog.list({ entity_type: "safety_action", entity_id: String(actionId) }),
    enabled: Number.isFinite(actionId) && hasPermission("auditlog:read"),
  });

  const [progress, setProgress] = React.useState("50");
  const [progressNote, setProgressNote] = React.useState("");
  const [evidenceSummary, setEvidenceSummary] = React.useState("");
  const [evidenceReference, setEvidenceReference] = React.useState("");
  const [verificationNotes, setVerificationNotes] = React.useState("");
  const [editOpen, setEditOpen] = React.useState(false);
  const [editForm, setEditForm] = React.useState({ title: "", description: "", due_date: "" });

  const action = actionQuery.data;
  const canUpdate = hasPermission("action:update");
  const canVerify = hasPermission("action:verify");
  const isOwner = Boolean(action && user && action.owner_id === user.id);
  const canEdit = canUpdate && Boolean(action) && !["verified", "cancelled"].includes(action!.status);
  const canVerifyThis =
    canVerify && action?.status === "evidence_submitted" && action.owner_id !== user?.id;

  React.useEffect(() => {
    if (action) {
      setProgress(String(action.progress));
      setEvidenceSummary(action.evidence_summary ?? "");
      setEvidenceReference(action.evidence_reference ?? "");
      setVerificationNotes(action.verification_notes ?? "");
      setEditForm({
        title: action.title,
        description: action.description,
        due_date: action.due_date,
      });
    }
  }, [action]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["action", actionId] });
    queryClient.invalidateQueries({ queryKey: ["actions"] });
    queryClient.invalidateQueries({ queryKey: ["hazard"] });
    queryClient.invalidateQueries({ queryKey: ["hazards"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    queryClient.invalidateQueries({ queryKey: ["audit-log"] });
  };

  const saveProgress = useMutation({
    mutationFn: () => api.actions.progress(actionId, { progress: Number(progress), note: progressNote || null }),
    onSuccess: () => {
      toast("success", "Progress recorded", "The action progress was updated.");
      setProgressNote("");
      invalidate();
    },
    onError: (error) => toast("error", "Progress not recorded", errorMessage(error)),
  });

  const submitEvidence = useMutation({
    mutationFn: () =>
      api.actions.evidence(actionId, {
        evidence_summary: evidenceSummary,
        evidence_reference: evidenceReference || null,
      }),
    onSuccess: () => {
      toast("success", "Evidence submitted", "An independent verifier must now review this action.");
      invalidate();
    },
    onError: (error) => toast("error", "Evidence not submitted", errorMessage(error)),
  });

  const decide = useMutation({
    mutationFn: (decision: "verified" | "rejected") =>
      api.actions.verify(actionId, { decision, verification_notes: verificationNotes }),
    onSuccess: (_data, decision) => {
      toast(
        decision === "verified" ? "success" : "info",
        decision === "verified" ? "Action verified" : "Evidence rejected",
        decision === "verified"
          ? "The action is closed out. The hazard status may have advanced but its residual risk did not change."
          : "The action was returned to in-progress for further work.",
      );
      invalidate();
    },
    onError: (error) => toast("error", "Verification failed", errorMessage(error)),
  });

  const saveEdit = useMutation({
    mutationFn: () =>
      api.actions.update(actionId, {
        title: editForm.title,
        description: editForm.description,
        due_date: editForm.due_date,
      }),
    onSuccess: () => {
      toast("success", "Action updated", "The action details were saved.");
      setEditOpen(false);
      invalidate();
    },
    onError: (error) => toast("error", "Action not updated", errorMessage(error)),
  });

  if (actionQuery.isLoading) return <LoadingBlock label="Loading safety action…" />;
  if (actionQuery.error) {
    return (
      <>
        <PageHeader title="Safety action" />
        <ErrorState message={(actionQuery.error as Error).message} onRetry={() => actionQuery.refetch()} />
      </>
    );
  }
  if (!action) return null;

  return (
    <div className="animate-fade-in">
      <Link
        to="/actions"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to safety actions
      </Link>
      <PageHeader
        eyebrow={`${action.reference} · ${humanize(action.action_type)}`}
        title={action.title}
        description={`Owner ${action.owner_name} · due ${formatDate(action.due_date)}`}
        actions={
          <>
            <StatusBadge status={action.status} />
            {action.is_overdue ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-red-100 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                <CalendarClock className="h-3 w-3" /> Overdue
              </span>
            ) : null}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-slate-400" /> Action detail
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{action.description}</p>
              <div className="mt-4 flex items-center gap-3">
                <Progress value={action.progress} className="flex-1" />
                <span className="text-xs font-medium text-slate-500">{action.progress}%</span>
              </div>
              <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <Detail label="Owner">
                  <span className="inline-flex items-center gap-1">
                    <UserRound className="h-3.5 w-3.5 text-slate-400" /> {action.owner_name}
                  </span>
                </Detail>
                <Detail label="Due date">{formatDate(action.due_date)}</Detail>
                <Detail label="Hazard">
                  {action.hazard_id ? (
                    <Link to={`/hazards/${action.hazard_id}`} className="font-mono text-primary-700 hover:underline">
                      {action.hazard_reference}
                    </Link>
                  ) : (
                    "—"
                  )}
                </Detail>
                <Detail label="Audit finding">
                  {action.audit_finding_id ? `Finding #${action.audit_finding_id}` : "—"}
                </Detail>
                <Detail label="Created">{formatDateTime(action.created_at)}</Detail>
                <Detail label="Verified by">{action.verified_by_name ?? "Not yet verified"}</Detail>
                <Detail label="Verified at">{formatDateTime(action.verified_at)}</Detail>
                <Detail label="Completed at">{formatDateTime(action.completed_at)}</Detail>
              </dl>
              {action.verification_notes ? (
                <div className="mt-4 rounded-lg bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Verification notes
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">{action.verification_notes}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-slate-400" /> Evidence
              </CardTitle>
              <CardDescription>
                The owner records what was done and where the evidence is retained, then submits for verification.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {action.evidence_summary ? (
                <div className="space-y-2 text-sm">
                  <p className="whitespace-pre-wrap text-slate-700">{action.evidence_summary}</p>
                  {action.evidence_reference ? (
                    <p className="font-mono text-[11px] text-slate-500">{action.evidence_reference}</p>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No evidence has been submitted yet.</p>
              )}

              {canEdit && action.status !== "evidence_submitted" ? (
                <form
                  className="mt-4 space-y-3 border-t border-slate-100 pt-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitEvidence.mutate();
                  }}
                >
                  <Field label="Evidence summary" hint="Minimum 10 characters" required>
                    <Textarea
                      value={evidenceSummary}
                      onChange={(event) => setEvidenceSummary(event.target.value)}
                      rows={3}
                      minLength={10}
                      required
                    />
                  </Field>
                  <Field label="Evidence reference">
                    <Input
                      value={evidenceReference}
                      onChange={(event) => setEvidenceReference(event.target.value)}
                      placeholder="Document ID, folder, physical location…"
                    />
                  </Field>
                  <Button type="submit" disabled={submitEvidence.isPending}>
                    {submitEvidence.isPending ? "Submitting…" : "Submit for verification"}
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>

          {hasPermission("auditlog:read") ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-4 w-4 text-slate-400" /> Action history
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {historyQuery.isLoading ? (
                  <LoadingBlock label="Loading history…" />
                ) : (historyQuery.data ?? []).length === 0 ? (
                  <p className="text-sm text-slate-500">No audit entries recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {(historyQuery.data ?? []).map((entry) => (
                      <div key={entry.id} className="flex items-start gap-3 text-sm">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-600" />
                        <div>
                          <p className="text-slate-800">{entry.summary}</p>
                          <p className="text-[11px] text-slate-400">
                            {entry.actor_name} · {formatDateTime(entry.created_at)} · {entry.action}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-5">
          {action.hazard_id ? (
            <Card className="border-primary-100 bg-primary-50/40">
              <CardContent className="p-4 text-sm text-slate-700">
                <p className="flex items-center gap-2 font-medium text-slate-800">
                  <ShieldAlert className="h-4 w-4 text-primary-700" /> Hazard controlled
                </p>
                <p className="mt-1 text-[13px] text-slate-600">
                  This action contributes to hazard{" "}
                  <Link to={`/hazards/${action.hazard_id}`} className="font-mono text-primary-700 hover:underline">
                    {action.hazard_reference}
                  </Link>
                  . Closing the action does not reduce residual risk; a separate residual assessment is required.
                </p>
              </CardContent>
            </Card>
          ) : null}

          {canEdit ? (
            <Card>
              <CardHeader>
                <CardTitle>Record progress</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveProgress.mutate();
                  }}
                >
                  <Field label={`Progress: ${progress}%`} required>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={progress}
                      onChange={(event) => setProgress(event.target.value)}
                      className="w-full accent-primary-700"
                    />
                  </Field>
                  <Field label="Progress note">
                    <Input
                      value={progressNote}
                      onChange={(event) => setProgressNote(event.target.value)}
                      placeholder="What has been completed?"
                    />
                  </Field>
                  <Button type="submit" variant="outline" className="w-full" disabled={saveProgress.isPending}>
                    {saveProgress.isPending ? "Saving…" : "Save progress"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {hasPermission("action:verify") ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-slate-400" /> Verification
                </CardTitle>
                <CardDescription>
                  {action.owner_id === user?.id
                    ? "You are the owner of this action. Segregation of duties prevents you from verifying it."
                    : action.status === "evidence_submitted"
                      ? "Review the evidence and record an independent decision."
                      : "Verification becomes available once evidence is submitted."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!canVerifyThis ? (
                  <InlineAlert tone="info">
                    {action.owner_id === user?.id
                      ? "An action owner cannot verify their own action."
                      : "No evidence is awaiting verification."}
                  </InlineAlert>
                ) : (
                  <form
                    className="space-y-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      decide.mutate("verified");
                    }}
                  >
                    <Field label="Verification notes" hint="Minimum 5 characters" required>
                      <Textarea
                        value={verificationNotes}
                        onChange={(event) => setVerificationNotes(event.target.value)}
                        rows={3}
                        minLength={5}
                        required
                      />
                    </Field>
                    <div className="flex gap-2">
                      <Button type="submit" variant="success" className="flex-1" disabled={decide.isPending}>
                        <CheckCircle2 className="h-4 w-4" /> Verify
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        className="flex-1"
                        disabled={decide.isPending}
                        onClick={() => decide.mutate("rejected")}
                      >
                        Reject evidence
                      </Button>
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          ) : null}

          {canEdit ? (
            <Card>
              <CardHeader>
                <CardTitle>Edit action</CardTitle>
              </CardHeader>
              <CardContent>
                {!editOpen ? (
                  <Button variant="outline" className="w-full" onClick={() => setEditOpen(true)}>
                    Edit title, description or due date
                  </Button>
                ) : (
                  <form
                    className="space-y-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      saveEdit.mutate();
                    }}
                  >
                    <Field label="Title" required>
                      <Input
                        value={editForm.title}
                        onChange={(event) => setEditForm({ ...editForm, title: event.target.value })}
                        minLength={5}
                        required
                      />
                    </Field>
                    <Field label="Description" required>
                      <Textarea
                        value={editForm.description}
                        onChange={(event) => setEditForm({ ...editForm, description: event.target.value })}
                        rows={3}
                        minLength={10}
                        required
                      />
                    </Field>
                    <Field label="Due date" required>
                      <Input
                        type="date"
                        value={editForm.due_date}
                        onChange={(event) => setEditForm({ ...editForm, due_date: event.target.value })}
                        required
                      />
                    </Field>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={saveEdit.isPending}>
                        Save changes
                      </Button>
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Assignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p className="flex items-center gap-2">
                <UserRound className="h-4 w-4 text-slate-400" /> {action.owner_name}
              </p>
              <p className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-slate-400" /> Due {formatDate(action.due_date)}
              </p>
              {isOwner ? (
                <p className="rounded-md bg-slate-50 p-2 text-[11px] text-slate-500">
                  You are the assigned owner of this action.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
