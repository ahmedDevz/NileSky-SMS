import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ClipboardCheck,
  FileText,
  History,
  Lock,
  MapPin,
  Plus,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, InlineAlert, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { ConfidentialBadge, StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/use-auth";
import { api, ApiError } from "@/services/api";
import { errorMessage, formatDateTime, humanize } from "@/lib/utils";

const reviewDispositions = ["hazard_indication", "safety_concern", "not_safety_related"];
const hazardCategories = [
  "operational",
  "maintenance_error",
  "human_factors",
  "equipment",
  "environment",
  "procedural",
  "fod",
  "other",
];

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children}</dd>
    </div>
  );
}

export function ReportDetailPage() {
  const { id } = useParams();
  const reportId = Number(id);
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { hasPermission, user } = useAuth();

  const reportQuery = useQuery({
    queryKey: ["report", reportId],
    queryFn: () => api.reports.get(reportId),
    enabled: Number.isFinite(reportId),
  });
  const historyQuery = useQuery({
    queryKey: ["audit-log", "safety_report", reportId],
    queryFn: () => api.auditLog.list({ entity_type: "safety_report", entity_id: String(reportId) }),
    enabled: Number.isFinite(reportId) && hasPermission("auditlog:read"),
  });
  const departments = useQuery({ queryKey: ["departments"], queryFn: api.organization.departments });
  const locations = useQuery({ queryKey: ["locations"], queryFn: api.organization.locations });

  const report = reportQuery.data;
  const canReview = hasPermission("report:review");
  const reviewable = report && ["submitted", "under_review"].includes(report.status);

  const [disposition, setDisposition] = React.useState("hazard_indication");
  const [reviewNotes, setReviewNotes] = React.useState("");
  const [hazardOpen, setHazardOpen] = React.useState(false);
  const [hazardForm, setHazardForm] = React.useState({
    title: "",
    description: "",
    category: "operational",
    department_id: "",
    location_id: "",
  });

  React.useEffect(() => {
    if (report) {
      setDisposition(report.disposition ?? "hazard_indication");
      setReviewNotes(report.review_notes ?? "");
    }
  }, [report]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["report", reportId] });
    queryClient.invalidateQueries({ queryKey: ["reports"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    queryClient.invalidateQueries({ queryKey: ["audit-log"] });
  };

  const startReview = useMutation({
    mutationFn: () => api.reports.startReview(reportId),
    onSuccess: () => {
      toast("success", "Review started", "You are recorded as the reviewer for this report.");
      invalidate();
    },
    onError: (error) => toast("error", "Unable to start review", errorMessage(error)),
  });

  const submitReview = useMutation({
    mutationFn: () =>
      api.reports.review(reportId, {
        disposition,
        review_notes: reviewNotes,
      }),
    onSuccess: (updated) => {
      toast("success", "Report reviewed", `Disposition recorded as ${humanize(updated.disposition)}.`);
      invalidate();
    },
    onError: (error) => toast("error", "Review not recorded", errorMessage(error)),
  });

  const createHazard = useMutation({
    mutationFn: () =>
      api.hazards.create({
        title: hazardForm.title,
        description: hazardForm.description,
        category: hazardForm.category,
        department_id: Number(hazardForm.department_id),
        location_id: hazardForm.location_id ? Number(hazardForm.location_id) : null,
        linked_report_ids: [reportId],
      }),
    onSuccess: (hazard) => {
      toast("success", "Hazard created", `${hazard.reference} is linked to this report.`);
      queryClient.invalidateQueries({ queryKey: ["hazards"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      navigate(`/hazards/${hazard.id}`);
    },
    onError: (error) => toast("error", "Hazard not created", errorMessage(error)),
  });

  const openHazardDialog = () => {
    if (!report) return;
    setHazardForm({
      title: report.title,
      description: report.description,
      category: "operational",
      department_id: String(report.department_id),
      location_id: report.location_id ? String(report.location_id) : "",
    });
    setHazardOpen(true);
  };

  if (reportQuery.isLoading) return <LoadingBlock label="Loading safety report…" />;
  if (reportQuery.error) {
    const forbidden = reportQuery.error instanceof ApiError && reportQuery.error.status === 403;
    return (
      <>
        <PageHeader title="Safety report" />
        <ErrorState
          message={
            forbidden
              ? "This report is confidential or outside your authorized scope. Access has been denied by the backend."
              : (reportQuery.error as Error).message
          }
          onRetry={forbidden ? undefined : () => reportQuery.refetch()}
        />
      </>
    );
  }
  if (!report) return null;

  return (
    <div className="animate-fade-in">
      <Link
        to="/reports"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to safety reports
      </Link>
      <PageHeader
        eyebrow={`${report.reference} · ${humanize(report.category)}`}
        title={report.title}
        description={`Submitted by ${report.reporter_name} on ${formatDateTime(report.created_at)}`}
        actions={
          <>
            <StatusBadge status={report.status} />
            <ConfidentialBadge show={report.is_confidential} />
            {hasPermission("hazard:create") ? (
              <Button variant="outline" onClick={openHazardDialog}>
                <Plus className="h-4 w-4" /> Create linked hazard
              </Button>
            ) : null}
          </>
        }
      />

      {report.is_confidential ? (
        <div className="mb-4">
          <InlineAlert tone="warning" title="Confidential report">
            This record is visible only to the reporter, authorized safety personnel and the Accountable Manager.
            Other managers and auditors cannot access its content.
          </InlineAlert>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-400" /> Report content
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{report.description}</p>
              <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <Detail label="Category">{humanize(report.category)}</Detail>
                <Detail label="Department">{report.department_name}</Detail>
                <Detail label="Location">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {report.location_name ?? "Not specified"}
                  </span>
                </Detail>
                <Detail label="Reporter">
                  <span className="inline-flex items-center gap-1">
                    <UserRound className="h-3.5 w-3.5 text-slate-400" />
                    {report.reporter_name}
                  </span>
                </Detail>
                <Detail label="Reviewed by">{report.reviewer_name ?? "Not yet reviewed"}</Detail>
                <Detail label="Reviewed at">{formatDateTime(report.reviewed_at)}</Detail>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-slate-400" /> Linked hazards
              </CardTitle>
              <CardDescription>
                A safety report can link to no hazard, one hazard, or several hazards. Links preserve traceability.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {report.linked_hazards.length === 0 ? (
                <EmptyState
                  title="No linked hazards"
                  description="If this report indicates a hazard, create a hazard record and retain the link."
                  icon={ShieldAlert}
                  action={
                    hasPermission("hazard:create") ? (
                      <Button size="sm" onClick={openHazardDialog}>
                        <Plus className="h-3.5 w-3.5" /> Create linked hazard
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="space-y-2">
                  {report.linked_hazards.map((hazard) => (
                    <Link
                      key={hazard.id}
                      to={`/hazards/${hazard.id}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 transition-colors hover:border-primary-200 hover:bg-primary-50/40"
                    >
                      <div>
                        <p className="font-mono text-[11px] text-slate-500">{hazard.reference}</p>
                        <p className="text-sm font-medium text-slate-800">{hazard.title}</p>
                      </div>
                      <StatusBadge status={hazard.status} />
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {hasPermission("auditlog:read") ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-4 w-4 text-slate-400" /> Report history
                </CardTitle>
                <CardDescription>Audit trail entries for this report</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {historyQuery.isLoading ? (
                  <LoadingBlock label="Loading history…" />
                ) : (historyQuery.data ?? []).length === 0 ? (
                  <p className="text-sm text-slate-500">No audit entries recorded for this report.</p>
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
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-slate-400" /> Review decision
              </CardTitle>
              <CardDescription>
                {reviewable
                  ? "Classify the report and record a clear review rationale."
                  : "This report has already been reviewed or closed."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!canReview ? (
                <InlineAlert tone="info">
                  Your role can view this report but cannot complete the review. A Safety Manager or Safety Officer
                  must record the decision.
                </InlineAlert>
              ) : !reviewable ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Disposition</p>
                    <p className="mt-0.5 text-sm font-medium text-slate-800">{humanize(report.disposition)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Review notes</p>
                    <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">
                      {report.review_notes ?? "No review notes recorded."}
                    </p>
                  </div>
                </div>
              ) : (
                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitReview.mutate();
                  }}
                >
                  {report.status === "submitted" ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => startReview.mutate()}
                      disabled={startReview.isPending}
                    >
                      Start formal review
                    </Button>
                  ) : (
                    <InlineAlert tone="info">Review in progress. Record the final disposition below.</InlineAlert>
                  )}
                  <Field label="Disposition" required>
                    <Select value={disposition} onChange={(event) => setDisposition(event.target.value)}>
                      {reviewDispositions.map((item) => (
                        <option key={item} value={item}>
                          {humanize(item)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Review notes" hint="Minimum 5 characters. State the basis for the decision." required>
                    <Textarea
                      value={reviewNotes}
                      onChange={(event) => setReviewNotes(event.target.value)}
                      rows={5}
                      minLength={5}
                      required
                      placeholder="Summarize the review, the safety significance and the required follow-up…"
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={submitReview.isPending}>
                    {submitReview.isPending ? "Recording…" : "Record review decision"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-slate-400" /> Confidentiality
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-600">
              {report.is_confidential ? (
                <p>
                  Restricted. Backend visibility checks apply to report lists, detail views and hazard links. A linked
                  hazard shows only a protected placeholder to users who cannot view the source report.
                </p>
              ) : (
                <p>
                  This report is not marked confidential. Department-scoped roles still see only records that belong
                  to their own department.
                </p>
              )}
              <p className="mt-2 text-[11px] text-slate-400">
                You are viewing as {user?.role_label}. Permission enforcement is performed by the API, not only the
                interface.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog
        open={hazardOpen}
        onOpenChange={setHazardOpen}
        title="Create a hazard linked to this report"
        description="The report remains unchanged; the new hazard is linked for traceability."
        className="max-w-2xl"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            createHazard.mutate();
          }}
        >
          <Field label="Hazard title" required>
            <Input
              value={hazardForm.title}
              onChange={(event) => setHazardForm({ ...hazardForm, title: event.target.value })}
              minLength={5}
              required
            />
          </Field>
          <Field label="Hazard description" required>
            <Textarea
              value={hazardForm.description}
              onChange={(event) => setHazardForm({ ...hazardForm, description: event.target.value })}
              rows={4}
              minLength={20}
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Hazard category" required>
              <Select
                value={hazardForm.category}
                onChange={(event) => setHazardForm({ ...hazardForm, category: event.target.value })}
              >
                {hazardCategories.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Department" required>
              <Select
                value={hazardForm.department_id}
                onChange={(event) => setHazardForm({ ...hazardForm, department_id: event.target.value })}
                required
              >
                <option value="">Select department</option>
                {departments.data?.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Location">
              <Select
                value={hazardForm.location_id}
                onChange={(event) => setHazardForm({ ...hazardForm, location_id: event.target.value })}
              >
                <option value="">Not specified</option>
                {locations.data?.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setHazardOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createHazard.isPending}>
              {createHazard.isPending ? "Creating…" : "Create hazard"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
