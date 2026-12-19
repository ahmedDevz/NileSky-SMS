import * as React from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GitPullRequest, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Tabs } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { errorMessage, formatDate, humanize } from "@/lib/utils";

const changeTypes = ["process", "equipment", "facility", "organization", "software", "procedure", "other"];

export function ChangesPage() {
  const { hasPermission, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = React.useState("all");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    title: "",
    description: "",
    change_type: "process",
    affected_areas: "",
    safety_impact: "",
    department_id: "",
    linked_hazard_ids: [] as number[],
  });

  const changes = useQuery({ queryKey: ["changes"], queryFn: api.changes.list });
  const departments = useQuery({ queryKey: ["departments"], queryFn: api.organization.departments });
  const hazards = useQuery({
    queryKey: ["hazards", "moc-link"],
    queryFn: () => api.hazards.list(),
    enabled: createOpen,
  });

  React.useEffect(() => {
    if (departments.data?.length && !form.department_id) {
      const preferred =
        (user?.department_id && departments.data.find((item) => item.id === user.department_id)) ||
        departments.data[0];
      setForm((current) => ({ ...current, department_id: String(preferred.id) }));
    }
  }, [departments.data, form.department_id, user?.department_id]);

  const createChange = useMutation({
    mutationFn: () =>
      api.changes.create({
        title: form.title,
        description: form.description,
        change_type: form.change_type,
        affected_areas: form.affected_areas,
        safety_impact: form.safety_impact,
        department_id: Number(form.department_id),
        linked_hazard_ids: form.linked_hazard_ids,
      }),
    onSuccess: (change) => {
      toast("success", "Change request created", `${change.reference} saved as a draft.`);
      setCreateOpen(false);
      setForm((current) => ({
        ...current,
        title: "",
        description: "",
        affected_areas: "",
        safety_impact: "",
        linked_hazard_ids: [],
      }));
      queryClient.invalidateQueries({ queryKey: ["changes"] });
    },
    onError: (error) => toast("error", "Change request not created", errorMessage(error)),
  });

  const data = changes.data ?? [];
  const filtered = tab === "all" ? data : data.filter((change) => change.status === tab);
  const counts = {
    draft: data.filter((change) => change.status === "draft").length,
    submitted: data.filter((change) => change.status === "submitted").length,
    authorized: data.filter((change) => change.status === "authorized").length,
    implemented: data.filter((change) => change.status === "implemented").length,
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Safety risk management · Change control"
        title="Management of change"
        description="Safety-significant changes are assessed before authorization and reviewed after implementation. At least one assessed hazard is required before authorization."
        actions={
          hasPermission("moc:create") ? (
            <Button onClick={() => setCreateOpen(true)} data-testid="new-change-button">
              <Plus className="h-4 w-4" /> New change request
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-4">
        {(
          [
            ["Draft", counts.draft],
            ["Submitted", counts.submitted],
            ["Authorized", counts.authorized],
            ["Implemented", counts.implemented],
          ] as const
        ).map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "all", label: "All", count: data.length },
              { value: "draft", label: "Draft" },
              { value: "submitted", label: "Submitted" },
              { value: "under_review", label: "Under review" },
              { value: "authorized", label: "Authorized" },
              { value: "implemented", label: "Implemented" },
              { value: "post_review_completed", label: "Post-review complete" },
              { value: "rejected", label: "Rejected" },
            ]}
          />
        </div>
        {changes.isLoading ? (
          <LoadingBlock />
        ) : changes.error ? (
          <div className="p-4">
            <ErrorState message={(changes.error as Error).message} onRetry={() => changes.refetch()} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No change requests"
            description="Change requests record the safety impact of planned changes before they are authorized."
            icon={GitPullRequest}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Change</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Linked hazards</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((change) => (
                <TableRow key={change.id}>
                  <TableCell className="font-mono text-xs text-slate-600">{change.reference}</TableCell>
                  <TableCell className="max-w-[300px]">
                    <Link
                      to={`/changes/${change.id}`}
                      className="block truncate font-medium text-slate-800 hover:text-primary-700"
                    >
                      {change.title}
                    </Link>
                    <p className="text-[11px] text-slate-400">{change.requested_by_name}</p>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">{humanize(change.change_type)}</TableCell>
                  <TableCell className="text-xs text-slate-600">{change.department_name}</TableCell>
                  <TableCell className="text-xs text-slate-600">{change.linked_hazards.length}</TableCell>
                  <TableCell>
                    <StatusBadge status={change.status} />
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">{formatDate(change.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create a change request"
        description="It is saved as a draft. Link hazards and record each initial assessment before authorization."
        className="max-w-3xl"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            createChange.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required>
              <Input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                minLength={5}
                required
              />
            </Field>
            <Field label="Change type" required>
              <Select
                value={form.change_type}
                onChange={(event) => setForm({ ...form, change_type: event.target.value })}
              >
                {changeTypes.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Description" hint="Minimum 20 characters" required>
            <Textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              rows={3}
              minLength={20}
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Affected areas" hint="Minimum 10 characters" required>
              <Textarea
                value={form.affected_areas}
                onChange={(event) => setForm({ ...form, affected_areas: event.target.value })}
                rows={2}
                minLength={10}
                required
              />
            </Field>
            <Field label="Safety impact" hint="Minimum 10 characters" required>
              <Textarea
                value={form.safety_impact}
                onChange={(event) => setForm({ ...form, safety_impact: event.target.value })}
                rows={2}
                minLength={10}
                required
              />
            </Field>
          </div>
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
          <Field label="Linked hazards" hint="Optional at draft. Required before authorization.">
            <div className="scrollbar-thin max-h-40 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
              {(hazards.data ?? []).length === 0 ? (
                <p className="px-2 py-1 text-xs text-slate-400">No accessible hazards.</p>
              ) : (
                hazards.data?.map((hazard) => (
                  <label key={hazard.id} className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={form.linked_hazard_ids.includes(hazard.id)}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          linked_hazard_ids: event.target.checked
                            ? [...current.linked_hazard_ids, hazard.id]
                            : current.linked_hazard_ids.filter((id) => id !== hazard.id),
                        }))
                      }
                    />
                    <span className="font-mono text-[11px] text-slate-500">{hazard.reference}</span>
                    <span className="truncate text-slate-700">{hazard.title}</span>
                  </label>
                ))
              )}
            </div>
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createChange.isPending}>
              {createChange.isPending ? "Creating…" : "Create draft"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
