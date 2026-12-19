import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FileText,
  History,
  ListChecks,
  Lock,
  MapPin,
  ShieldAlert,
  Target,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, InlineAlert, LoadingBlock, PageHeader, Progress } from "@/components/ui/misc";
import { RiskMatrix } from "@/components/risk-matrix";
import { RiskBadge, StatusBadge } from "@/components/status-badge";
import { useToast } from "@/components/ui/toast";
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

export function HazardDetailPage() {
  const { id } = useParams();
  const hazardId = Number(id);
  const { hasPermission, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const hazardQuery = useQuery({
    queryKey: ["hazard", hazardId],
    queryFn: () => api.hazards.get(hazardId),
    enabled: Number.isFinite(hazardId),
  });
  const criteriaQuery = useQuery({ queryKey: ["risk-criteria"], queryFn: api.risk.criteria });
  const assessmentsQuery = useQuery({
    queryKey: ["assessments", hazardId],
    queryFn: () => api.risk.assessments(hazardId),
    enabled: Number.isFinite(hazardId),
  });
  const actionsQuery = useQuery({
    queryKey: ["actions", "hazard", hazardId],
    queryFn: () => api.actions.list({ hazard_id: hazardId }),
    enabled: Number.isFinite(hazardId),
  });
  const usersQuery = useQuery({
    queryKey: ["assignable-users"],
    queryFn: api.users.assignable,
    enabled: hasPermission("action:create"),
  });
  const historyQuery = useQuery({
    queryKey: ["audit-log", "hazard", hazardId],
    queryFn: () => api.auditLog.list({ entity_type: "hazard", entity_id: String(hazardId) }),
    enabled: Number.isFinite(hazardId) && hasPermission("auditlog:read"),
  });

  const [initialForm, setInitialForm] = React.useState({ likelihood: "3", severity: "3", rationale: "" });
  const [residualForm, setResidualForm] = React.useState({ likelihood: "3", severity: "3", rationale: "" });
  const [actionForm, setActionForm] = React.useState({
    title: "",
    description: "",
    action_type: "mitigation",
    owner_id: "",
    due_date: todayISO(),
  });
  const [acceptJustification, setAcceptJustification] = React.useState("");
  const [closureNotes, setClosureNotes] = React.useState("");
  const [reportLink, setReportLink] = React.useState("");

  const hazard = hazardQuery.data;
  const actions = actionsQuery.data ?? [];
  const verifiedActions = actions.filter((action) => action.status === "verified").length;
  const nonCancelledActions = actions.filter((action) => action.status !== "cancelled").length;

  React.useEffect(() => {
    if (usersQuery.data?.length && !actionForm.owner_id) {
      setActionForm((current) => ({ ...current, owner_id: String(usersQuery.data[0].id) }));
    }
  }, [usersQuery.data, actionForm.owner_id]);

  React.useEffect(() => {
    if (usersQuery.data?.length && !actionForm.owner_id) {
      setActionForm((current) => ({ ...current, owner_id: String(usersQuery.data[0].id) }));
    }
  }, [usersQuery.data, actionForm.owner_id]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["hazard", hazardId] });
    queryClient.invalidateQueries({ queryKey: ["hazards"] });
    queryClient.invalidateQueries({ queryKey: ["assessments", hazardId] });
    queryClient.invalidateQueries({ queryKey: ["actions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    queryClient.invalidateQueries({ queryKey: ["audit-log"] });
  };

  const addInitial = useMutation({
    mutationFn: () =>
      api.risk.addAssessment(
        hazardId,
        {
          likelihood: Number(initialForm.likelihood),
          severity: Number(initialForm.severity),
          rationale: initialForm.rationale,
        },
        "initial",
      ),
    onSuccess: () => {
      toast("success", "Initial risk recorded", "The hazard now has a current initial risk assessment.");
      setInitialForm({ likelihood: "3", severity: "3", rationale: "" });
      invalidate();
    },
    onError: (error) => toast("error", "Assessment not recorded", errorMessage(error)),
  });

  const addResidual = useMutation({
    mutationFn: () =>
      api.risk.addAssessment(
        hazardId,
        {
          likelihood: Number(residualForm.likelihood),
          severity: Number(residualForm.severity),
          rationale: residualForm.rationale,
        },
        "residual",
      ),
    onSuccess: () => {
      toast("success", "Residual risk recorded", "The residual risk is ready for formal acceptance.");
      setResidualForm({ likelihood: "3", severity: "3", rationale: "" });
      invalidate();
    },
    onError: (error) => toast("error", "Residual assessment not recorded", errorMessage(error)),
  });

  const createAction = useMutation({
    mutationFn: () =>
      api.actions.create({
        hazard_id: hazardId,
        audit_finding_id: null,
        title: actionForm.title,
        description: actionForm.description,
        action_type: actionForm.action_type,
        owner_id: Number(actionForm.owner_id),
        due_date: actionForm.due_date,
      }),
    onSuccess: (action) => {
      toast("success", "Safety action created", `${action.reference} assigned to ${action.owner_name}.`);
      setActionForm((current) => ({ ...current, title: "", description: "" }));
      invalidate();
    },
    onError: (error) => toast("error", "Action not created", errorMessage(error)),
  });

  const acceptRisk = useMutation({
    mutationFn: () => api.risk.accept(hazardId, acceptJustification),
    onSuccess: () => {
      toast("success", "Residual risk accepted", "The hazard is ready for closure.");
      setAcceptJustification("");
      invalidate();
    },
    onError: (error) => toast("error", "Risk acceptance not recorded", errorMessage(error)),
  });

  const closeHazard = useMutation({
    mutationFn: () => api.hazards.close(hazardId, closureNotes),
    onSuccess: () => {
      toast("success", "Hazard closed", "Closure was recorded after risk acceptance.");
      setClosureNotes("");
      invalidate();
    },
    onError: (error) => toast("error", "Hazard not closed", errorMessage(error)),
  });

  const linkReport = useMutation({
    mutationFn: () => api.hazards.linkReport(hazardId, Number(reportLink)),
    onSuccess: () => {
      toast("success", "Report linked", "The report is now traceable from this hazard.");
      setReportLink("");
      invalidate();
    },
    onError: (error) => toast("error", "Report not linked", errorMessage(error)),
  });

  if (hazardQuery.isLoading) return <LoadingBlock label="Loading hazard record…" />;
  if (hazardQuery.error) {
    return (
      <>
        <PageHeader title="Hazard" />
        <ErrorState message={(hazardQuery.error as Error).message} onRetry={() => hazardQuery.refetch()} />
      </>
    );
  }
  if (!hazard) return null;

  const canInitial = hasPermission("risk:assess") && ["open", "under_assessment"].includes(hazard.status);
  const hasInitialRisk = Boolean(hazard.initial_risk);
  const canResidual =
    hasPermission("risk:assess") &&
    hasInitialRisk &&
    !["risk_accepted", "closed"].includes(hazard.status);
  const canCreateAction =
    hasPermission("action:create") &&
    hasInitialRisk &&
    !["risk_accepted", "closed"].includes(hazard.status);
  const canAccept = hasPermission("risk:accept") && hazard.status === "residual_assessed";
  const highResidual = hazard.residual_risk?.risk_category === "high";
  const canClose = hasPermission("hazard:close") && hazard.status === "risk_accepted";
  const residualReady =
    verifiedActions > 0 && verifiedActions === nonCancelledActions && nonCancelledActions > 0;

  const markers = [
    ...(hazard.initial_risk
      ? [
          {
            likelihood: hazard.initial_risk.likelihood,
            severity: hazard.initial_risk.severity,
            label: "Initial",
            kind: "initial" as const,
          },
        ]
      : []),
    ...(hazard.residual_risk
      ? [
          {
            likelihood: hazard.residual_risk.likelihood,
            severity: hazard.residual_risk.severity,
            label: "Residual",
            kind: "residual" as const,
          },
        ]
      : []),
  ];

  return (
    <div className="animate-fade-in">
      <Link
        to="/hazards"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to hazard register
      </Link>
      <PageHeader
        eyebrow={`${hazard.reference} · ${humanize(hazard.category)}`}
        title={hazard.title}
        description={`Registered by ${hazard.created_by_name} on ${formatDate(hazard.created_at)}`}
        actions={
          <>
            <StatusBadge status={hazard.status} />
            <RiskBadge category={hazard.initial_risk?.risk_category} score={hazard.initial_risk?.risk_score} />
            {hazard.residual_risk ? (
              <RiskBadge category={hazard.residual_risk.risk_category} score={hazard.residual_risk.risk_score} />
            ) : null}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-slate-400" /> Hazard description
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{hazard.description}</p>
              <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <Detail label="Department">{hazard.department_name}</Detail>
                <Detail label="Location">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {hazard.location_name ?? "Not specified"}
                  </span>
                </Detail>
                <Detail label="Actions">
                  {hazard.open_action_count} open / {hazard.action_count} total
                </Detail>
                <Detail label="Closed">{formatDateTime(hazard.closed_at)}</Detail>
                {hazard.closure_notes ? (
                  <div className="sm:col-span-2">
                    <Detail label="Closure notes">{hazard.closure_notes}</Detail>
                  </div>
                ) : null}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-4 w-4 text-slate-400" /> Risk assessment matrix
              </CardTitle>
              <CardDescription>
                Project-defined 5×5 matrix. Low 1–4 · Medium 5–12 · High 15–25. These thresholds are NileSky design
                decisions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {criteriaQuery.isLoading ? (
                <LoadingBlock label="Loading risk criteria…" />
              ) : criteriaQuery.error ? (
                <ErrorState message={(criteriaQuery.error as Error).message} />
              ) : (
                <RiskMatrix criteria={criteriaQuery.data} markers={markers} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-slate-400" /> Risk assessment history
              </CardTitle>
              <CardDescription>Assessments are append-only records; closing an action never reduces risk by itself.</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {assessmentsQuery.isLoading ? (
                <LoadingBlock label="Loading assessments…" />
              ) : (assessmentsQuery.data ?? []).length === 0 ? (
                <EmptyState
                  title="No risk assessment recorded"
                  description="Record an initial risk assessment before creating mitigation actions."
                  icon={Target}
                />
              ) : (
                <div className="space-y-3">
                  {(assessmentsQuery.data ?? []).map((assessment) => (
                    <div key={assessment.id} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={assessment.assessment_type} />
                          <RiskBadge category={assessment.risk_category} score={assessment.risk_score} />
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {formatDate(assessment.assessment_date)} · {assessment.assessor_name}
                        </p>
                      </div>
                      <p className="mt-2 text-sm text-slate-700">{assessment.rationale}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Likelihood {assessment.likelihood} × Severity {assessment.severity} = {assessment.risk_score}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-slate-400" /> Safety actions
                </CardTitle>
                <CardDescription>
                  {verifiedActions} verified · {nonCancelledActions - verifiedActions} outstanding
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/actions">Open action register</Link>
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              {actionsQuery.isLoading ? (
                <LoadingBlock label="Loading actions…" />
              ) : actions.length === 0 ? (
                <EmptyState
                  title="No safety actions"
                  description="After the initial assessment, create a mitigation action with an owner and due date."
                  icon={ListChecks}
                />
              ) : (
                <div className="space-y-2">
                  {actions.map((action) => (
                    <Link
                      key={action.id}
                      to={`/actions/${action.id}`}
                      className="block rounded-lg border border-slate-200 p-3 transition-colors hover:border-primary-200 hover:bg-primary-50/30"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-[11px] text-slate-500">{action.reference}</p>
                          <p className="text-sm font-medium text-slate-800">{action.title}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {action.is_overdue ? (
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-red-600">
                              Overdue
                            </span>
                          ) : null}
                          <StatusBadge status={action.status} />
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-500">
                        <span>Owner: {action.owner_name}</span>
                        <span>Due: {formatDate(action.due_date)}</span>
                        <span>{action.progress}%</span>
                      </div>
                      <Progress value={action.progress} className="mt-2" />
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-400" /> Linked safety reports
              </CardTitle>
              <CardDescription>Source reports retain their own visibility and confidentiality rules.</CardDescription>
            </CardHeader>
            <CardContent>
              {(hazard.linked_reports ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">No safety reports are linked to this hazard.</p>
              ) : (
                <div className="space-y-2">
                  {(hazard.linked_reports ?? []).map((report) => (
                    <Link
                      key={report.id}
                      to={`/reports/${report.id}`}
                      className="flex items-start justify-between rounded-lg border border-slate-200 px-4 py-3 hover:border-primary-200 hover:bg-primary-50/30"
                    >
                      <div>
                        <p className="font-mono text-[11px] text-slate-500">{report.reference}</p>
                        <p className="text-sm font-medium text-slate-800">{report.title}</p>
                        <p className="text-[11px] text-slate-400">{report.reporter_name}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {report.is_confidential ? <Lock className="h-3.5 w-3.5 text-violet-500" /> : null}
                        <StatusBadge status={report.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
              {hasPermission("hazard:update") && hazard.status !== "closed" ? (
                <form
                  className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-end"
                  onSubmit={(event) => {
                    event.preventDefault();
                    linkReport.mutate();
                  }}
                >
                  <Field label="Link an existing report by ID" className="flex-1">
                    <Input
                      type="number"
                      min={1}
                      value={reportLink}
                      onChange={(event) => setReportLink(event.target.value)}
                      placeholder="Safety report ID"
                      required
                    />
                  </Field>
                  <Button type="submit" variant="outline" disabled={linkReport.isPending || !reportLink}>
                    Link report
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>

          {hasPermission("auditlog:read") ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-4 w-4 text-slate-400" /> Hazard history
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
          <Card>
            <CardHeader>
              <CardTitle>Workflow status</CardTitle>
              <CardDescription>Current: {humanize(hazard.status)}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <WorkflowStep done label="Hazard registered" />
              <WorkflowStep done={Boolean(hazard.initial_risk)} label="Initial risk assessed" />
              <WorkflowStep done={hazard.action_count > 0} label="Mitigation actions created" />
              <WorkflowStep done={residualReady} label="All actions verified" />
              <WorkflowStep done={Boolean(hazard.residual_risk)} label="Residual risk assessed" />
              <WorkflowStep done={hazard.status === "risk_accepted" || hazard.status === "closed"} label="Residual risk accepted" />
              <WorkflowStep done={hazard.status === "closed"} label="Hazard closed" />
              <p className="rounded-md bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-500">
                An initial assessment is required before actions. Residual risk requires every non-cancelled action
                to be verified. High residual risk can only be accepted by the Accountable Manager.
              </p>
            </CardContent>
          </Card>

          {canInitial ? (
            <Card>
              <CardHeader>
                <CardTitle>Initial risk assessment</CardTitle>
                <CardDescription>Append a documented initial assessment.</CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    addInitial.mutate();
                  }}
                >
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Likelihood" required>
                      <Select
                        value={initialForm.likelihood}
                        onChange={(event) => setInitialForm({ ...initialForm, likelihood: event.target.value })}
                      >
                        {[1, 2, 3, 4, 5].map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Severity" required>
                      <Select
                        value={initialForm.severity}
                        onChange={(event) => setInitialForm({ ...initialForm, severity: event.target.value })}
                      >
                        {[1, 2, 3, 4, 5].map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field label="Rationale" hint="Minimum 10 characters" required>
                    <Textarea
                      value={initialForm.rationale}
                      onChange={(event) => setInitialForm({ ...initialForm, rationale: event.target.value })}
                      rows={3}
                      minLength={10}
                      required
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={addInitial.isPending}>
                    {addInitial.isPending ? "Recording…" : "Record initial assessment"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {canCreateAction ? (
            <Card>
              <CardHeader>
                <CardTitle>Create mitigation action</CardTitle>
                <CardDescription>The owner must submit evidence before verification.</CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    createAction.mutate();
                  }}
                >
                  <Field label="Title" required>
                    <Input
                      value={actionForm.title}
                      onChange={(event) => setActionForm({ ...actionForm, title: event.target.value })}
                      minLength={5}
                      required
                    />
                  </Field>
                  <Field label="Description" required>
                    <Textarea
                      value={actionForm.description}
                      onChange={(event) => setActionForm({ ...actionForm, description: event.target.value })}
                      rows={3}
                      minLength={10}
                      required
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Type" required>
                      <Select
                        value={actionForm.action_type}
                        onChange={(event) => setActionForm({ ...actionForm, action_type: event.target.value })}
                      >
                        {["mitigation", "corrective", "preventive"].map((item) => (
                          <option key={item} value={item}>
                            {humanize(item)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Owner" required>
                      <Select
                        value={actionForm.owner_id}
                        onChange={(event) => setActionForm({ ...actionForm, owner_id: event.target.value })}
                        required
                      >
                        <option value="">Select owner</option>
                        {usersQuery.data?.map((owner) => (
                          <option key={owner.id} value={owner.id}>
                            {owner.full_name} · {owner.role_label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field label="Due date" required>
                    <Input
                      type="date"
                      value={actionForm.due_date}
                      onChange={(event) => setActionForm({ ...actionForm, due_date: event.target.value })}
                      required
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={createAction.isPending}>
                    {createAction.isPending ? "Creating…" : "Create action"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {canResidual ? (
            <Card>
              <CardHeader>
                <CardTitle>Residual risk assessment</CardTitle>
                <CardDescription>
                  {residualReady
                    ? "All non-cancelled actions are verified. Record the residual risk."
                    : `${verifiedActions} of ${nonCancelledActions} non-cancelled actions are verified.`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!residualReady ? (
                  <InlineAlert tone="warning">
                    The backend rejects a residual assessment until at least one action is verified and all non-cancelled actions are verified.
                  </InlineAlert>
                ) : null}
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    addResidual.mutate();
                  }}
                >
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Likelihood" required>
                      <Select
                        value={residualForm.likelihood}
                        onChange={(event) => setResidualForm({ ...residualForm, likelihood: event.target.value })}
                      >
                        {[1, 2, 3, 4, 5].map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Severity" required>
                      <Select
                        value={residualForm.severity}
                        onChange={(event) => setResidualForm({ ...residualForm, severity: event.target.value })}
                      >
                        {[1, 2, 3, 4, 5].map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field label="Rationale" hint="Minimum 10 characters" required>
                    <Textarea
                      value={residualForm.rationale}
                      onChange={(event) => setResidualForm({ ...residualForm, rationale: event.target.value })}
                      rows={3}
                      minLength={10}
                      required
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={addResidual.isPending || !residualReady}>
                    {addResidual.isPending ? "Recording…" : "Record residual assessment"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {canAccept ? (
            <Card>
              <CardHeader>
                <CardTitle>Accept residual risk</CardTitle>
                <CardDescription>
                  {hazard.residual_risk
                    ? `${humanize(hazard.residual_risk.risk_category)} · score ${hazard.residual_risk.risk_score}`
                    : "No residual assessment"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {highResidual && user?.role !== "accountable_manager" ? (
                  <InlineAlert tone="danger">
                    High residual risk can only be accepted by the Accountable Manager. Your attempt will be
                    rejected by the backend.
                  </InlineAlert>
                ) : null}
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    acceptRisk.mutate();
                  }}
                >
                  <Field label="Acceptance justification" hint="Minimum 10 characters" required>
                    <Textarea
                      value={acceptJustification}
                      onChange={(event) => setAcceptJustification(event.target.value)}
                      rows={4}
                      minLength={10}
                      required
                      placeholder="Explain why the residual risk is tolerable and any monitoring required…"
                    />
                  </Field>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={acceptRisk.isPending || (highResidual && user?.role !== "accountable_manager")}
                  >
                    {acceptRisk.isPending ? "Recording…" : "Accept residual risk"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {canClose ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Close hazard
                </CardTitle>
                <CardDescription>Only available after authorized risk acceptance.</CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    closeHazard.mutate();
                  }}
                >
                  <Field label="Closure notes" hint="Minimum 10 characters" required>
                    <Textarea
                      value={closureNotes}
                      onChange={(event) => setClosureNotes(event.target.value)}
                      rows={4}
                      minLength={10}
                      required
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={closeHazard.isPending}>
                    {closeHazard.isPending ? "Closing…" : "Close hazard"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {hazard.acceptances && hazard.acceptances.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Risk acceptances</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {hazard.acceptances.map((acceptance) => (
                  <div key={acceptance.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                    <p className="text-slate-700">{acceptance.justification}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      <UserRound className="mr-1 inline h-3 w-3" />
                      {acceptance.accepted_by_name} · {formatDateTime(acceptance.accepted_at)}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function WorkflowStep({ done, label }: { done: boolean; label: string }) {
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
