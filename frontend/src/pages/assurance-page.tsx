import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ClipboardCheck,
  Plus,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, InlineAlert, LoadingBlock, PageHeader, Tabs } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { errorMessage, formatDate, formatDateTime, formatNumber, humanize, todayISO } from "@/lib/utils";
import type { Audit, SPI } from "@/types";

const frequencies = ["monthly", "quarterly", "annual"];
const directions = ["lower_is_better", "higher_is_better"];

function targetTone(status: string) {
  if (status === "on_target") return "text-emerald-700";
  if (status === "off_target") return "text-red-700";
  return "text-slate-500";
}

export function AssurancePage() {
  const [tab, setTab] = React.useState("spis");
  const { hasPermission } = useAuth();

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Component 3 · Safety assurance"
        title="Safety assurance"
        description="Safety performance indicators are measured against targets and organisational audits generate findings tracked to verified corrective actions."
      />
      <Card>
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "spis", label: "Safety performance indicators" },
              { value: "audits", label: "Audits & findings" },
            ]}
          />
        </div>
        <CardContent className="p-4 sm:p-5">
          {tab === "spis" ? <SPISection canManage={hasPermission("assurance:manage")} /> : null}
          {tab === "audits" ? <AuditsSection canManage={hasPermission("audit:manage")} /> : null}
        </CardContent>
      </Card>
    </div>
  );
}

function SPISection({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const spis = useQuery({ queryKey: ["spis"], queryFn: api.assurance.spis });
  const users = useQuery({
    queryKey: ["assignable-users"],
    queryFn: api.users.assignable,
    enabled: canManage,
  });

  const [createOpen, setCreateOpen] = React.useState(false);
  const [measureFor, setMeasureFor] = React.useState<SPI | null>(null);
  const [spiForm, setSpiForm] = React.useState({
    code: "",
    name: "",
    definition: "",
    formula: "",
    unit: "",
    data_source: "",
    frequency: "monthly",
    owner_id: "",
    target_value: "",
    direction: "lower_is_better",
  });
  const [measureForm, setMeasureForm] = React.useState({ period: "", value: "", notes: "" });

  React.useEffect(() => {
    if (users.data?.length && !spiForm.owner_id) {
      setSpiForm((current) => ({ ...current, owner_id: String(users.data[0].id) }));
    }
  }, [users.data, spiForm.owner_id]);

  const createSpi = useMutation({
    mutationFn: () =>
      api.assurance.createSpi({
        code: spiForm.code,
        name: spiForm.name,
        definition: spiForm.definition,
        formula: spiForm.formula,
        unit: spiForm.unit,
        data_source: spiForm.data_source,
        frequency: spiForm.frequency,
        owner_id: Number(spiForm.owner_id),
        target_value: spiForm.target_value ? Number(spiForm.target_value) : null,
        direction: spiForm.direction,
      }),
    onSuccess: (spi) => {
      toast("success", "Indicator created", `${spi.code} is now tracked.`);
      setCreateOpen(false);
      setSpiForm((current) => ({ ...current, code: "", name: "", definition: "", formula: "", unit: "", data_source: "" }));
      queryClient.invalidateQueries({ queryKey: ["spis"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (error) => toast("error", "Indicator not created", errorMessage(error)),
  });

  const addMeasurement = useMutation({
    mutationFn: () =>
      api.assurance.addMeasurement(measureFor!.id, {
        period: measureForm.period,
        value: Number(measureForm.value),
        notes: measureForm.notes || null,
      }),
    onSuccess: () => {
      toast("success", "Measurement recorded", "The indicator target status was recalculated.");
      setMeasureFor(null);
      setMeasureForm({ period: "", value: "", notes: "" });
      queryClient.invalidateQueries({ queryKey: ["spis"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (error) => toast("error", "Measurement not recorded", errorMessage(error)),
  });

  const data = spis.data ?? [];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {data.length} indicators · {data.filter((spi) => spi.target_status === "off_target").length} off target
        </p>
        {canManage ? (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New indicator
          </Button>
        ) : null}
      </div>

      {spis.isLoading ? (
        <LoadingBlock />
      ) : spis.error ? (
        <ErrorState message={(spis.error as Error).message} onRetry={() => spis.refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="No indicators" description="Define safety performance indicators to monitor the SMS." icon={Activity} />
      ) : (
        <div className="space-y-3">
          {data.map((spi) => (
            <Card key={spi.id} className="shadow-none">
              <CardContent className="p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {spi.code}
                      </span>
                      <p className="font-medium text-slate-900">{spi.name}</p>
                      <StatusBadge status={spi.target_status === "on_target" ? "verified" : spi.target_status === "off_target" ? "high" : "draft"} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{spi.definition}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {spi.formula} · {spi.frequency} · source: {spi.data_source}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Latest</p>
                      <p className={`text-lg font-semibold ${targetTone(spi.target_status)}`}>
                        {spi.latest_value === null ? "—" : `${formatNumber(spi.latest_value, 2)} ${spi.unit}`}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {spi.latest_period ?? "No data"} · target{" "}
                        {spi.target_value === null ? "—" : formatNumber(spi.target_value, 2)}
                      </p>
                    </div>
                    {spi.direction === "lower_is_better" ? (
                      <TrendingDown className="h-4 w-4 text-slate-400" />
                    ) : (
                      <TrendingUp className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <p className="text-[11px] text-slate-400">
                    Owner {spi.owner_name} · {spi.measurements.length} measurement(s)
                  </p>
                  {canManage ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setMeasureFor(spi);
                        setMeasureForm({ period: "", value: "", notes: "" });
                      }}
                    >
                      <Plus className="h-3 w-3" /> Record measurement
                    </Button>
                  ) : null}
                </div>
                {spi.measurements.length > 0 ? (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400">
                          <th className="py-1 pr-3 font-semibold">Period</th>
                          <th className="py-1 pr-3 font-semibold">Value</th>
                          <th className="py-1 pr-3 font-semibold">Recorded by</th>
                          <th className="py-1 font-semibold">Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...spi.measurements].reverse().map((measurement) => (
                          <tr key={measurement.id} className="border-t border-slate-100">
                            <td className="py-1 pr-3 font-mono text-slate-600">{measurement.period}</td>
                            <td className="py-1 pr-3 font-medium text-slate-800">
                              {formatNumber(measurement.value, 2)} {spi.unit}
                            </td>
                            <td className="py-1 pr-3 text-slate-500">{measurement.recorded_by_name}</td>
                            <td className="py-1 text-slate-500">{measurement.notes ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen} title="New safety performance indicator" className="max-w-2xl">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            createSpi.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Code" required>
              <Input value={spiForm.code} onChange={(event) => setSpiForm({ ...spiForm, code: event.target.value })} minLength={2} required />
            </Field>
            <Field label="Name" required>
              <Input value={spiForm.name} onChange={(event) => setSpiForm({ ...spiForm, name: event.target.value })} minLength={3} required />
            </Field>
          </div>
          <Field label="Definition" hint="Minimum 10 characters" required>
            <Textarea value={spiForm.definition} onChange={(event) => setSpiForm({ ...spiForm, definition: event.target.value })} rows={2} minLength={10} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Formula" required>
              <Input value={spiForm.formula} onChange={(event) => setSpiForm({ ...spiForm, formula: event.target.value })} minLength={5} required />
            </Field>
            <Field label="Unit" required>
              <Input value={spiForm.unit} onChange={(event) => setSpiForm({ ...spiForm, unit: event.target.value })} required />
            </Field>
          </div>
          <Field label="Data source" required>
            <Input value={spiForm.data_source} onChange={(event) => setSpiForm({ ...spiForm, data_source: event.target.value })} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Frequency" required>
              <Select value={spiForm.frequency} onChange={(event) => setSpiForm({ ...spiForm, frequency: event.target.value })}>
                {frequencies.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Direction" required>
              <Select value={spiForm.direction} onChange={(event) => setSpiForm({ ...spiForm, direction: event.target.value })}>
                {directions.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Owner" required>
              <Select value={spiForm.owner_id} onChange={(event) => setSpiForm({ ...spiForm, owner_id: event.target.value })} required>
                {users.data?.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.full_name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Target value">
              <Input type="number" step="0.01" value={spiForm.target_value} onChange={(event) => setSpiForm({ ...spiForm, target_value: event.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createSpi.isPending}>
              Create indicator
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(measureFor)}
        onOpenChange={(open) => {
          if (!open) setMeasureFor(null);
        }}
        title={`Record measurement${measureFor ? ` · ${measureFor.code}` : ""}`}
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            addMeasurement.mutate();
          }}
        >
          <Field label="Period" hint="Format YYYY-MM or YYYY-Qn" required>
            <Input value={measureForm.period} onChange={(event) => setMeasureForm({ ...measureForm, period: event.target.value })} placeholder="2026-03 or 2026-Q1" required />
          </Field>
          <Field label="Value" required>
            <Input type="number" step="0.01" value={measureForm.value} onChange={(event) => setMeasureForm({ ...measureForm, value: event.target.value })} required />
          </Field>
          <Field label="Notes">
            <Textarea value={measureForm.notes} onChange={(event) => setMeasureForm({ ...measureForm, notes: event.target.value })} rows={2} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setMeasureFor(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addMeasurement.isPending}>
              Record measurement
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function AuditsSection({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const audits = useQuery({ queryKey: ["audits"], queryFn: api.assurance.audits });
  const users = useQuery({
    queryKey: ["assignable-users"],
    queryFn: api.users.assignable,
    enabled: canManage,
  });

  const [createOpen, setCreateOpen] = React.useState(false);
  const [findingFor, setFindingFor] = React.useState<Audit | null>(null);
  const [auditForm, setAuditForm] = React.useState({ title: "", scope: "", scheduled_date: todayISO(), auditor_id: "" });
  const [findingForm, setFindingForm] = React.useState({ description: "", severity: "medium" });

  React.useEffect(() => {
    if (users.data?.length && !auditForm.auditor_id) {
      setAuditForm((current) => ({ ...current, auditor_id: String(users.data[0].id) }));
    }
  }, [users.data, auditForm.auditor_id]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["audits"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const createAudit = useMutation({
    mutationFn: () =>
      api.assurance.createAudit({
        title: auditForm.title,
        scope: auditForm.scope,
        scheduled_date: auditForm.scheduled_date,
        auditor_id: Number(auditForm.auditor_id),
      }),
    onSuccess: (audit) => {
      toast("success", "Audit planned", `${audit.reference} has been scheduled.`);
      setCreateOpen(false);
      setAuditForm((current) => ({ ...current, title: "", scope: "" }));
      invalidate();
    },
    onError: (error) => toast("error", "Audit not created", errorMessage(error)),
  });

  const setStatus = useMutation({
    mutationFn: ({ auditId, status }: { auditId: number; status: string }) =>
      api.assurance.updateAudit(auditId, { status }),
    onSuccess: (audit) => {
      toast("success", "Audit updated", `Status set to ${humanize(audit.status)}.`);
      invalidate();
    },
    onError: (error) => toast("error", "Audit not updated", errorMessage(error)),
  });

  const addFinding = useMutation({
    mutationFn: () =>
      api.assurance.addFinding(findingFor!.id, {
        description: findingForm.description,
        severity: findingForm.severity,
      }),
    onSuccess: () => {
      toast("success", "Finding recorded", "A corrective action can now be attached to the finding.");
      setFindingFor(null);
      setFindingForm({ description: "", severity: "medium" });
      invalidate();
    },
    onError: (error) => toast("error", "Finding not recorded", errorMessage(error)),
  });

  const updateFinding = useMutation({
    mutationFn: ({ findingId, status }: { findingId: number; status: string }) =>
      api.assurance.updateFinding(findingId, { status }),
    onSuccess: () => {
      toast("success", "Finding updated", "The finding status was changed.");
      invalidate();
    },
    onError: (error) => toast("error", "Finding not updated", errorMessage(error)),
  });

  const data = audits.data ?? [];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {data.length} audits · {data.reduce((sum, audit) => sum + audit.findings.filter((f) => f.status === "open").length, 0)}{" "}
          open findings
        </p>
        {canManage ? (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Plan audit
          </Button>
        ) : null}
      </div>

      {audits.isLoading ? (
        <LoadingBlock />
      ) : audits.error ? (
        <ErrorState message={(audits.error as Error).message} onRetry={() => audits.refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="No audits" description="Plan an internal audit to generate findings." icon={ClipboardCheck} />
      ) : (
        <div className="space-y-3">
          {data.map((audit) => (
            <Card key={audit.id} className="shadow-none">
              <CardContent className="p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-slate-500">{audit.reference}</span>
                      <p className="font-medium text-slate-900">{audit.title}</p>
                      <StatusBadge status={audit.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{audit.scope}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Auditor {audit.auditor_name} · scheduled {formatDate(audit.scheduled_date)} · completed{" "}
                      {formatDate(audit.completed_date)}
                    </p>
                  </div>
                  {canManage ? (
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {audit.status === "planned" ? (
                        <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ auditId: audit.id, status: "in_progress" })}>
                          Start
                        </Button>
                      ) : null}
                      {audit.status === "in_progress" ? (
                        <Button size="sm" onClick={() => setStatus.mutate({ auditId: audit.id, status: "completed" })}>
                          <ShieldCheck className="h-3.5 w-3.5" /> Complete
                        </Button>
                      ) : null}
                      <Button size="sm" variant="outline" onClick={() => setFindingFor(audit)}>
                        <Plus className="h-3 w-3" /> Finding
                      </Button>
                    </div>
                  ) : null}
                </div>
                {audit.summary ? <p className="mt-2 text-sm text-slate-600">{audit.summary}</p> : null}

                <div className="mt-3 border-t border-slate-100 pt-3">
                  {audit.findings.length === 0 ? (
                    <p className="text-xs text-slate-400">No findings recorded for this audit.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Finding</TableHead>
                          <TableHead>Severity</TableHead>
                          <TableHead>Corrective action</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {audit.findings.map((finding) => (
                          <TableRow key={finding.id}>
                            <TableCell className="max-w-[360px] text-xs text-slate-700">{finding.description}</TableCell>
                            <TableCell>
                              <StatusBadge status={finding.severity} />
                            </TableCell>
                            <TableCell className="text-xs text-slate-600">
                              {finding.corrective_action_id ? `#${finding.corrective_action_id}` : "Not linked"}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={finding.status} />
                            </TableCell>
                            <TableCell>
                              {canManage && finding.status === "open" ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => updateFinding.mutate({ findingId: finding.id, status: "closed" })}
                                >
                                  Close
                                </Button>
                              ) : null}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen} title="Plan an audit" className="max-w-xl">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            createAudit.mutate();
          }}
        >
          <Field label="Title" required>
            <Input value={auditForm.title} onChange={(event) => setAuditForm({ ...auditForm, title: event.target.value })} minLength={5} required />
          </Field>
          <Field label="Scope" hint="Minimum 10 characters" required>
            <Textarea value={auditForm.scope} onChange={(event) => setAuditForm({ ...auditForm, scope: event.target.value })} rows={3} minLength={10} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Scheduled date" required>
              <Input type="date" value={auditForm.scheduled_date} onChange={(event) => setAuditForm({ ...auditForm, scheduled_date: event.target.value })} required />
            </Field>
            <Field label="Auditor" required>
              <Select value={auditForm.auditor_id} onChange={(event) => setAuditForm({ ...auditForm, auditor_id: event.target.value })} required>
                {users.data?.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.full_name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createAudit.isPending}>
              Plan audit
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(findingFor)}
        onOpenChange={(open) => {
          if (!open) setFindingFor(null);
        }}
        title={`Record finding${findingFor ? ` · ${findingFor.reference}` : ""}`}
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            addFinding.mutate();
          }}
        >
          <Field label="Description" hint="Minimum 10 characters" required>
            <Textarea value={findingForm.description} onChange={(event) => setFindingForm({ ...findingForm, description: event.target.value })} rows={3} minLength={10} required />
          </Field>
          <Field label="Severity" required>
            <Select value={findingForm.severity} onChange={(event) => setFindingForm({ ...findingForm, severity: event.target.value })}>
              {["low", "medium", "high"].map((item) => (
                <option key={item} value={item}>
                  {humanize(item)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setFindingFor(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addFinding.isPending}>
              Record finding
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
