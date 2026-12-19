import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Filter, Lock, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfidentialBadge, StatusBadge } from "@/components/status-badge";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { errorMessage, formatDate, humanize } from "@/lib/utils";

const categories = [
  "hazard",
  "occurrence",
  "near_miss",
  "human_factors",
  "maintenance_error",
  "fod",
  "tool_control",
  "procedural",
  "other",
];

export function ReportsPage() {
  const { user, hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [mine, setMine] = React.useState(false);
  const [createOpen, setCreateOpen] = React.useState(searchParams.get("new") === "1");

  const reports = useQuery({
    queryKey: ["reports", status, category, search, mine],
    queryFn: () => api.reports.list({ status, category, q: search, mine }),
  });
  const departments = useQuery({ queryKey: ["departments"], queryFn: api.organization.departments });
  const locations = useQuery({ queryKey: ["locations"], queryFn: api.organization.locations });

  React.useEffect(() => {
    if (searchParams.get("new") === "1") {
      setCreateOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const [form, setForm] = React.useState({
    title: "",
    description: "",
    category: "hazard",
    department_id: "",
    location_id: "",
    is_confidential: false,
  });

  React.useEffect(() => {
    if (departments.data?.length && !form.department_id) {
      const defaultDepartment =
        (user?.department_id && departments.data.find((item) => item.id === user.department_id)) ||
        departments.data[0];
      setForm((current) => ({ ...current, department_id: String(defaultDepartment.id) }));
    }
  }, [departments.data, form.department_id, user?.department_id]);

  const createReport = useMutation({
    mutationFn: () =>
      api.reports.create({
        title: form.title,
        description: form.description,
        category: form.category,
        department_id: Number(form.department_id),
        location_id: form.location_id ? Number(form.location_id) : null,
        is_confidential: form.is_confidential,
      }),
    onSuccess: (report) => {
      toast("success", "Safety report submitted", `${report.reference} is now available for review.`);
      setCreateOpen(false);
      setForm({
        title: "",
        description: "",
        category: "hazard",
        department_id: form.department_id,
        location_id: "",
        is_confidential: false,
      });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (error) => toast("error", "Report not submitted", errorMessage(error)),
  });

  const canFilterMine = !hasPermission("report:read_all");
  const reportsData = reports.data ?? [];

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Component 1 · Safety reporting"
        title="Safety reporting"
        description="Submit safety concerns and track their review. Reports and hazards are separate records: a report may identify no hazard, one hazard, or several."
        actions={
          <Button onClick={() => setCreateOpen(true)} data-testid="new-report-button">
            <Plus className="h-4 w-4" /> Submit report
          </Button>
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reference, title or description…"
                className="pl-9"
              />
            </div>
            <Select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under review</option>
              <option value="classified">Classified</option>
              <option value="closed">Closed</option>
            </Select>
            <Select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {humanize(item)}
                </option>
              ))}
            </Select>
            {canFilterMine ? (
              <label className="flex h-9 items-center gap-2 rounded-md border border-slate-200 px-3 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={mine}
                  onChange={(event) => setMine(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-primary-700 focus:ring-primary-500"
                />
                My reports only
              </label>
            ) : (
              <div className="flex h-9 items-center gap-2 rounded-md bg-slate-50 px-3 text-xs text-slate-500">
                <Lock className="h-3.5 w-3.5" /> Showing your own reports
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4 overflow-hidden">
        {reports.isLoading ? (
          <LoadingBlock />
        ) : reports.error ? (
          <div className="p-4">
            <ErrorState message={(reports.error as Error).message} onRetry={() => reports.refetch()} />
          </div>
        ) : reportsData.length === 0 ? (
          <EmptyState
            title="No safety reports found"
            description={
              search || status || category
                ? "Try adjusting the filters, or submit a new safety report."
                : "No reports have been submitted yet."
            }
            icon={ClipboardList}
            action={
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Submit the first report
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Report</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Department / location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead className="text-right">Open</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reportsData.map((report) => (
                <TableRow key={report.id}>
                  <TableCell>
                    <div className="flex items-center gap-1.5 font-mono text-xs font-medium text-slate-700">
                      {report.reference}
                      {report.is_confidential ? <Lock className="h-3 w-3 text-violet-500" /> : null}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[300px]">
                    <Link to={`/reports/${report.id}`} className="block truncate font-medium text-slate-800 hover:text-primary-700">
                      {report.title}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {report.reporter_name} · {report.linked_hazards.length} linked hazard
                      {report.linked_hazards.length === 1 ? "" : "s"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600">{humanize(report.category)}</span>
                    {report.is_confidential ? (
                      <div className="mt-1">
                        <ConfidentialBadge show />
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-slate-700">{report.department_name}</p>
                    <p className="text-[11px] text-slate-400">{report.location_name ?? "No location"}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={report.status} />
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">{formatDate(report.created_at)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" asChild>
                      <Link to={`/reports/${report.id}`}>View</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
        <Filter className="h-3.5 w-3.5" />
        {reportsData.length} report{reportsData.length === 1 ? "" : "s"} shown
        {hasPermission("report:confidential")
          ? " · Confidential reports are visible because your role is authorized."
          : " · Confidential reports are restricted."}
      </div>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Submit a safety report"
        description="Describe what you observed. Reports are reviewed by authorized safety personnel."
        className="max-w-2xl"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            createReport.mutate();
          }}
        >
          <Field label="Report title" required>
            <Input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              placeholder="Short, factual summary of the safety concern"
              minLength={5}
              maxLength={200}
              required
              data-testid="report-title"
            />
          </Field>
          <Field
            label="Observed safety issue"
            hint="Include what happened or could happen, where, and any immediate action taken. Minimum 20 characters."
            required
          >
            <Textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Describe the observation without assigning blame…"
              rows={5}
              minLength={20}
              required
              data-testid="report-description"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" required>
              <Select
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Department" required>
              <Select
                value={form.department_id}
                onChange={(event) => setForm({ ...form, department_id: event.target.value })}
                required
              >
                <option value="">Select department</option>
                {departments.data?.map((department) => (
                  <option
                    key={department.id}
                    value={department.id}
                    disabled={user?.department_id !== null && !hasPermission("report:read_all") && department.id !== user?.department_id}
                  >
                    {department.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Location">
              <Select
                value={form.location_id}
                onChange={(event) => setForm({ ...form, location_id: event.target.value })}
              >
                <option value="">Not specified</option>
                {locations.data?.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-start gap-2 rounded-md border border-violet-100 bg-violet-50/50 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={form.is_confidential}
                  onChange={(event) => setForm({ ...form, is_confidential: event.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                />
                <span className="text-xs">
                  <span className="flex items-center gap-1 font-semibold text-violet-900">
                    <Lock className="h-3 w-3" /> Mark as confidential
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-relaxed text-violet-700/80">
                    Restricted to you, Safety Management and the Accountable Manager. Auditors and other managers
                    will not see the report content.
                  </span>
                </span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createReport.isPending} data-testid="report-submit">
              {createReport.isPending ? "Submitting…" : "Submit report"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
