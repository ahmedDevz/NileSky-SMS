import * as React from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { RiskBadge, StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { errorMessage, formatDate, humanize } from "@/lib/utils";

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

const hazardStatuses = [
  "open",
  "under_assessment",
  "mitigation_in_progress",
  "mitigation_verified",
  "residual_assessed",
  "risk_accepted",
  "closed",
];

export function HazardsPage() {
  const { hasPermission, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    title: "",
    description: "",
    category: "operational",
    department_id: "",
    location_id: "",
  });

  const hazards = useQuery({
    queryKey: ["hazards", status, category, search],
    queryFn: () => api.hazards.list({ status, category, q: search }),
  });
  const departments = useQuery({ queryKey: ["departments"], queryFn: api.organization.departments });
  const locations = useQuery({ queryKey: ["locations"], queryFn: api.organization.locations });

  React.useEffect(() => {
    if (departments.data?.length && !form.department_id) {
      const preferred =
        (user?.department_id && departments.data.find((item) => item.id === user.department_id)) ||
        departments.data[0];
      setForm((current) => ({ ...current, department_id: String(preferred.id) }));
    }
  }, [departments.data, form.department_id, user?.department_id]);

  const createHazard = useMutation({
    mutationFn: () =>
      api.hazards.create({
        title: form.title,
        description: form.description,
        category: form.category,
        department_id: Number(form.department_id),
        location_id: form.location_id ? Number(form.location_id) : null,
        linked_report_ids: [],
      }),
    onSuccess: (hazard) => {
      toast("success", "Hazard created", `${hazard.reference} is now in the hazard register.`);
      setCreateOpen(false);
      setForm((current) => ({ ...current, title: "", description: "", location_id: "" }));
      queryClient.invalidateQueries({ queryKey: ["hazards"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (error) => toast("error", "Hazard not created", errorMessage(error)),
  });

  const data = hazards.data ?? [];
  const highRisk = data.filter(
    (hazard) =>
      hazard.initial_risk?.risk_category === "high" || hazard.residual_risk?.risk_category === "high",
  ).length;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Component 2 · Hazard identification and risk"
        title="Hazard register"
        description="Every hazard carries its initial and residual risk history. Risk scores use the documented NileSky 5×5 matrix."
        actions={
          hasPermission("hazard:create") ? (
            <Button onClick={() => setCreateOpen(true)} data-testid="new-hazard-button">
              <Plus className="h-4 w-4" /> Register hazard
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Hazards shown</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{data.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Closed</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {data.filter((hazard) => hazard.status === "closed").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">High risk</p>
            <p className="mt-1 text-2xl font-semibold text-red-700">{highRisk}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search hazard reference or title…"
                className="pl-9"
              />
            </div>
            <Select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {hazardStatuses.map((item) => (
                <option key={item} value={item}>
                  {humanize(item)}
                </option>
              ))}
            </Select>
            <Select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {hazardCategories.map((item) => (
                <option key={item} value={item}>
                  {humanize(item)}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4 overflow-hidden">
        {hazards.isLoading ? (
          <LoadingBlock />
        ) : hazards.error ? (
          <div className="p-4">
            <ErrorState message={(hazards.error as Error).message} onRetry={() => hazards.refetch()} />
          </div>
        ) : data.length === 0 ? (
          <EmptyState
            title="No hazards found"
            description={
              search || status || category
                ? "Adjust the filters or register a new hazard."
                : "No hazards have been recorded yet."
            }
            icon={ShieldAlert}
            action={
              hasPermission("hazard:create") ? (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-3.5 w-3.5" /> Register the first hazard
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Hazard</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Initial risk</TableHead>
                <TableHead>Residual risk</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
                <TableHead>Registered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((hazard) => (
                <TableRow key={hazard.id}>
                  <TableCell className="font-mono text-xs text-slate-600">{hazard.reference}</TableCell>
                  <TableCell className="max-w-[280px]">
                    <Link
                      to={`/hazards/${hazard.id}`}
                      className="block truncate font-medium text-slate-800 hover:text-primary-700"
                    >
                      {hazard.title}
                    </Link>
                    <p className="truncate text-[11px] text-slate-400">{hazard.location_name ?? "No location"}</p>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">{humanize(hazard.category)}</TableCell>
                  <TableCell className="text-xs text-slate-600">{hazard.department_name}</TableCell>
                  <TableCell>
                    <RiskBadge
                      category={hazard.initial_risk?.risk_category}
                      score={hazard.initial_risk?.risk_score}
                    />
                  </TableCell>
                  <TableCell>
                    <RiskBadge
                      category={hazard.residual_risk?.risk_category}
                      score={hazard.residual_risk?.risk_score}
                    />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={hazard.status} />
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {hazard.open_action_count} open / {hazard.action_count}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">{formatDate(hazard.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Register a hazard"
        description="Record the hazard independent of any report. Reports can be linked later from the hazard detail."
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
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              minLength={5}
              maxLength={200}
              required
              placeholder="Short, factual statement of the hazard"
            />
          </Field>
          <Field label="Hazard description" hint="Minimum 20 characters" required>
            <Textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              rows={4}
              minLength={20}
              required
              placeholder="Describe the hazard, where it exists, and the potential consequence…"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" required>
              <Select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {hazardCategories.map((item) => (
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
                  <option key={department.id} value={department.id}>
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
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createHazard.isPending}>
              {createHazard.isPending ? "Registering…" : "Register hazard"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
