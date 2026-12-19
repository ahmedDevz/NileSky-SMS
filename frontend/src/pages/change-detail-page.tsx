import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  GitPullRequest,
  History,
  Send,
  ShieldAlert,
  UserRound,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { ErrorState, InlineAlert, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { errorMessage, formatDate, formatDateTime, humanize, todayISO } from "@/lib/utils";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children}</dd>
    </div>
  );
}

export function ChangeDetailPage() {
  const { id } = useParams();
  const changeId = Number(id);
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const changeQuery = useQuery({
    queryKey: ["change", changeId],
    queryFn: () => api.changes.get(changeId),
    enabled: Number.isFinite(changeId),
  });
  const historyQuery = useQuery({
    queryKey: ["audit-log", "change_request", changeId],
    queryFn: () => api.auditLog.list({ entity_type: "change_request", entity_id: String(changeId) }),
    enabled: Number.isFinite(changeId) && hasPermission("auditlog:read"),
  });

  const [linkHazard, setLinkHazard] = React.useState("");
  const [decision, setDecision] = React.useState("approved");
  const [authorizationNotes, setAuthorizationNotes] = React.useState("");
  const [implementationNotes, setImplementationNotes] = React.useState("");
  const [postReviewNotes, setPostReviewNotes] = React.useState("");
  const [postReviewDate, setPostReviewDate] = React.useState(todayISO());

  const change = changeQuery.data;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["change", changeId] });
    queryClient.invalidateQueries({ queryKey: ["changes"] });
    queryClient.invalidateQueries({ queryKey: ["audit-log"] });
  };

  const mutation = (fn: () => Promise<unknown>, successTitle: string, successBody: string) =>
    useMutation({
      mutationFn: fn,
      onSuccess: () => {
        toast("success", successTitle, successBody);
        invalidate();
      },
      onError: (error) => toast("error", "Update not recorded", errorMessage(error)),
    });

  const submit = mutation(
    () => api.changes.submit(changeId),
    "Submitted for review",
    "The change request is now awaiting authorization.",
  );
  const startReview = mutation(
    () => api.changes.startReview(changeId),
    "Review started",
    "The change request is under formal review.",
  );
  const authorize = mutation(
    () => api.changes.authorize(changeId, { decision, authorization_notes: authorizationNotes }),
    "Decision recorded",
    `The change request was ${decision}.`,
  );
  const link = mutation(
    () => api.changes.linkHazard(changeId, Number(linkHazard)),
    "Hazard linked",
    "The hazard is now part of the change assessment.",
  );
  const implement = mutation(
    () => api.changes.implement(changeId, implementationNotes),
    "Implementation recorded",
    "A post-implementation review is now due.",
  );
  const postReview = mutation(
    () => api.changes.postReview(changeId, { post_review_notes: postReviewNotes, post_review_date: postReviewDate }),
    "Post-implementation review completed",
    "The change lifecycle is complete.",
  );

  if (changeQuery.isLoading) return <LoadingBlock label="Loading change request…" />;
  if (changeQuery.error) {
    return (
      <>
        <PageHeader title="Change request" />
        <ErrorState message={(changeQuery.error as Error).message} onRetry={() => changeQuery.refetch()} />
      </>
    );
  }
  if (!change) return null;

  const unassessed = change.linked_hazards.filter((hazard) => !hazard.has_initial_assessment);
  const canLink = hasPermission("moc:create") && ["draft", "submitted"].includes(change.status);
  const canAuthorize = hasPermission("moc:authorize") && ["submitted", "under_review"].includes(change.status);

  return (
    <div className="animate-fade-in">
      <Link
        to="/changes"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to management of change
      </Link>
      <PageHeader
        eyebrow={`${change.reference} · ${humanize(change.change_type)}`}
        title={change.title}
        description={`Requested by ${change.requested_by_name} · ${formatDate(change.created_at)}`}
        actions={<StatusBadge status={change.status} />}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-400" /> Change description
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{change.description}</p>
              <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <Detail label="Change type">{humanize(change.change_type)}</Detail>
                <Detail label="Department">{change.department_name}</Detail>
                <div className="sm:col-span-2">
                  <Detail label="Affected areas">{change.affected_areas}</Detail>
                </div>
                <div className="sm:col-span-2">
                  <Detail label="Safety impact">{change.safety_impact}</Detail>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-slate-400" /> Linked hazards
              </CardTitle>
              <CardDescription>
                Authorization requires at least one linked hazard and an initial assessment for every linked hazard.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {change.linked_hazards.length === 0 ? (
                <InlineAlert tone="warning">
                  No hazards are linked. Link at least one assessed hazard before authorization.
                </InlineAlert>
              ) : (
                <div className="space-y-2">
                  {change.linked_hazards.map((hazard) => (
                    <Link
                      key={hazard.id}
                      to={`/hazards/${hazard.id}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 hover:border-primary-200 hover:bg-primary-50/30"
                    >
                      <div>
                        <p className="font-mono text-[11px] text-slate-500">{hazard.reference}</p>
                        <p className="text-sm font-medium text-slate-800">{hazard.title}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!hazard.has_initial_assessment ? (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-600">
                            No initial assessment
                          </span>
                        ) : null}
                        <StatusBadge status={hazard.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
              {canLink ? (
                <form
                  className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-end"
                  onSubmit={(event) => {
                    event.preventDefault();
                    link.mutate();
                  }}
                >
                  <Field label="Link hazard by ID" className="flex-1">
                    <Input
                      type="number"
                      min={1}
                      value={linkHazard}
                      onChange={(event) => setLinkHazard(event.target.value)}
                      required
                    />
                  </Field>
                  <Button type="submit" variant="outline" disabled={link.isPending || !linkHazard}>
                    Link hazard
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Authorized decision</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <dl className="grid gap-4 sm:grid-cols-2">
                <Detail label="Authorized by">{change.authorized_by_name ?? "Not yet decided"}</Detail>
                <Detail label="Authorized at">{formatDateTime(change.authorized_at)}</Detail>
                <div className="sm:col-span-2">
                  <Detail label="Authorization notes">{change.authorization_notes ?? "—"}</Detail>
                </div>
                <div className="sm:col-span-2">
                  <Detail label="Implementation notes">{change.implementation_notes ?? "—"}</Detail>
                </div>
                <Detail label="Implemented at">{formatDateTime(change.implemented_at)}</Detail>
                <Detail label="Post-review date">{formatDate(change.post_review_date)}</Detail>
                <div className="sm:col-span-2">
                  <Detail label="Post-review notes">{change.post_review_notes ?? "—"}</Detail>
                </div>
              </dl>
            </CardContent>
          </Card>

          {hasPermission("auditlog:read") ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-4 w-4 text-slate-400" /> Change history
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
          {hasPermission("moc:create") && change.status === "draft" ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-slate-400" /> Submit for review
                </CardTitle>
                <CardDescription>Only submitted changes can be reviewed and authorized.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full" onClick={() => submit.mutate()} disabled={submit.isPending}>
                  Submit change request
                </Button>
              </CardContent>
            </Card>
          ) : null}

          {hasPermission("moc:authorize") && change.status === "submitted" ? (
            <Card>
              <CardHeader>
                <CardTitle>Begin formal review</CardTitle>
              </CardHeader>
              <CardContent>
                <Button className="w-full" onClick={() => startReview.mutate()} disabled={startReview.isPending}>
                  Start review
                </Button>
              </CardContent>
            </Card>
          ) : null}

          {canAuthorize ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GitPullRequest className="h-4 w-4 text-slate-400" /> Authorization decision
                </CardTitle>
                <CardDescription>
                  {unassessed.length > 0
                    ? "Authorization will be rejected until every linked hazard has an initial assessment."
                    : "Record the decision and its basis."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {unassessed.length > 0 ? (
                  <InlineAlert tone="warning">
                    Missing initial assessment: {unassessed.map((hazard) => hazard.reference).join(", ")}
                  </InlineAlert>
                ) : null}
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    authorize.mutate();
                  }}
                >
                  <Field label="Decision" required>
                    <Select value={decision} onChange={(event) => setDecision(event.target.value)}>
                      <option value="approved">Approve</option>
                      <option value="rejected">Reject</option>
                    </Select>
                  </Field>
                  <Field label="Authorization notes" hint="Minimum 5 characters" required>
                    <Textarea
                      value={authorizationNotes}
                      onChange={(event) => setAuthorizationNotes(event.target.value)}
                      rows={3}
                      minLength={5}
                      required
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={authorize.isPending}>
                    Record decision
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {hasPermission("moc:implement") && change.status === "authorized" ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Record implementation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    implement.mutate();
                  }}
                >
                  <Field label="Implementation notes" hint="Minimum 10 characters" required>
                    <Textarea
                      value={implementationNotes}
                      onChange={(event) => setImplementationNotes(event.target.value)}
                      rows={3}
                      minLength={10}
                      required
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={implement.isPending}>
                    Mark as implemented
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {hasPermission("moc:implement") && change.status === "implemented" ? (
            <Card>
              <CardHeader>
                <CardTitle>Post-implementation review</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    postReview.mutate();
                  }}
                >
                  <Field label="Review date" required>
                    <Input
                      type="date"
                      value={postReviewDate}
                      onChange={(event) => setPostReviewDate(event.target.value)}
                      required
                    />
                  </Field>
                  <Field label="Review notes" hint="Minimum 10 characters" required>
                    <Textarea
                      value={postReviewNotes}
                      onChange={(event) => setPostReviewNotes(event.target.value)}
                      rows={3}
                      minLength={10}
                      required
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={postReview.isPending}>
                    Complete post-review
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Lifecycle</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Step done={change.status !== "draft"} label="Submitted" />
              <Step done={["under_review", "authorized", "rejected", "implemented", "post_review_completed"].includes(change.status)} label="Reviewed" />
              <Step done={["authorized", "implemented", "post_review_completed"].includes(change.status)} label="Authorized" />
              <Step done={["implemented", "post_review_completed"].includes(change.status)} label="Implemented" />
              <Step done={change.status === "post_review_completed"} label="Post-review completed" />
              {change.status === "rejected" ? (
                <p className="flex items-center gap-1 text-red-600">
                  <XCircle className="h-4 w-4" /> This change was rejected.
                </p>
              ) : null}
              <p className="flex items-center gap-1 text-[11px] text-slate-400">
                <UserRound className="h-3 w-3" /> Requested by {change.requested_by_name}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Step({ done, label }: { done: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={
          done
            ? "flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
            : "h-4 w-4 rounded-full border border-slate-300 bg-white"
        }
      >
        {done ? <CheckCircle2 className="h-3 w-3" /> : null}
      </span>
      <span className={done ? "text-slate-700" : "text-slate-400"}>{label}</span>
    </div>
  );
}
