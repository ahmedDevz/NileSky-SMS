import * as React from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ListChecks, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Progress } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { errorMessage, formatDate, humanize, todayISO } from "@/lib/utils";

const actionStatuses = ["open", "in_progress", "evidence_submitted", "verified", "cancelled"];
const actionTypes = ["mitigation", "corrective", "preventive"];

export function ActionsPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = React.useState("");
  const [mine, setMine] = React.useState(false);
  const [overdue, setOverdue] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    linkType: "hazard",
    hazard_id: "",
    audit_finding_id: "",
    title: "",
    description: "",
    action_type: "mitigation",
    owner_id: "",
    due_date: todayISO(),
  });

  const actions = useQuery({
    queryKey: ["actions", status, mine, overdue],
    queryFn: () => api.actions.list({ status, mine, overdue }),
  });
  const users = useQuery({
    queryKey: ["assignable-users"],
    queryFn: api.users.assignable,
    enabled: hasPermission("action:create"),
  });

  React.useEffect(() => {
    if (users.data?.length && !form.owner_id) {
      setForm((current) => ({ ...current, owner_id: String(users.data[0].id) }));
    }
  }, [users.data, form.owner_id]);

  const createAction = useMutation({
    mutationFn: () =>
      api.actions.create({
        hazard_id: form.linkType === "hazard" && form.hazard_id ? Number(form.hazard_id) : null,
        audit_finding_id:
          form.linkType === "finding" && form.audit_finding_id ? Number(form.audit_finding_id) : null,
        title: form.title,
        description: form.description,
        action_type: form.action_type,
        owner_id: Number(form.owner_id),
        due_date: form.due_date,
      }),
    onSuccess: (action) => {
      toast("success", "Safety action created", `${action.reference} assigned to ${action.owner_name}.`);
      setCreateOpen(false);
      setForm((current) => ({ ...current, title: "", description: "", hazard_id: "", audit_finding_id: "" }));
      queryClient.invalidateQueries({ queryKey: ["actions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (error) => toast("error", "Action not created", errorMessage(error)),
  });

  const data = (actions.data ?? []).filter((action) => {
    if (!search) return true;
    const needle = search.toLowerCase();
    return (
      action.reference.toLowerCase().includes(needle) ||
      action.title.toLowerCase().includes(needle) ||
      action.owner_name.toLowerCase().includes(needle)
    );
  });
  const openCount = data.filter((action) => !["verified", "cancelled"].includes(action.status)).length;
  const overdueCount = data.filter((action) => action.is_overdue).length;
  const verifiedCount = data.filter((action) => action.status === "verified").length;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Safety risk management · Corrective and preventive"
        title="Safety actions"
        description="Actions are assigned, evidenced and independently verified. Verification never changes a hazard's residual risk automatically."
        actions={
          hasPermission("action:create") ? (
            <Button onClick={() => setCreateOpen(true)} data-testid="new-action-button">
              <Plus className="h-4 w-4" /> Create action
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Open</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{openCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Overdue</p>
            <p className="mt-1 text-2xl font-semibold text-red-700">{overdueCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Verified</p>
            <p className="mt-1 text-2xl font-semibold text-emerald-700">{verifiedCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reference, title or owner…"
                className="pl-9"
              />
            </div>
            <Select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {actionStatuses.map((item) => (
                <option key={item} value={item}>
                  {humanize(item)}
                </option>
              ))}
            </Select>
            <label className="flex items-center gap-2 rounded-md border border-slate-200 px-3 text-sm text-slate-600">
              <input type="checkbox" checked={mine} onChange={(event) => setMine(event.target.checked)} />
              Assigned to me
            </label>
            <label className="flex items-center gap-2 rounded-md border border-slate-200 px-3 text-sm text-slate-600">
              <input type="checkbox" checked={overdue} onChange={(event) => setOverdue(event.target.checked)} />
              Overdue only
            </label>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4 overflow-hidden">
        {actions.isLoading ? (
          <LoadingBlock />
        ) : actions.error ? (
          <div className="p-4">
            <ErrorState message={(actions.error as Error).message} onRetry={() => actions.refetch()} />
          </div>
        ) : data.length === 0 ? (
          <EmptyState
            title="No safety actions found"
            description={
              search || status || mine || overdue
                ? "Adjust the filters to widen the search."
                : "Actions are created from a hazard or an audit finding."
            }
            icon={ListChecks}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="w-[150px]">Progress</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((action) => (
                <TableRow key={action.id}>
                  <TableCell className="font-mono text-xs text-slate-600">{action.reference}</TableCell>
                  <TableCell className="max-w-[300px]">
                    <Link
                      to={`/actions/${action.id}`}
                      className="block truncate font-medium text-slate-800 hover:text-primary-700"
                    >
                      {action.title}
                    </Link>
                    <p className="text-[11px] text-slate-400">{humanize(action.action_type)}</p>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {action.hazard_id ? (
                      <Link to={`/hazards/${action.hazard_id}`} className="font-mono hover:text-primary-700">
                        {action.hazard_reference}
                      </Link>
                    ) : action.audit_finding_id ? (
                      <span className="font-mono">Finding #{action.audit_finding_id}</span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">{action.owner_name}</TableCell>
                  <TableCell className="text-xs">
                    <span className={action.is_overdue ? "font-semibold text-red-600" : "text-slate-600"}>
                      {formatDate(action.due_date)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Progress value={action.progress} className="w-20" />
                      <span className="text-[11px] text-slate-500">{action.progress}%</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={action.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create a safety action"
        description="Link the action to a hazard (after initial assessment) or to an open audit finding."
        className="max-w-2xl"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            createAction.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Link to" required>
              <Select
                value={form.linkType}
                onChange={(event) => setForm({ ...form, linkType: event.target.value })}
              >
                <option value="hazard">Hazard</option>
                <option value="finding">Audit finding</option>
              </Select>
            </Field>
            {form.linkType === "hazard" ? (
              <Field label="Hazard ID" hint="The hazard must already have an initial assessment." required>
                <Input
                  type="number"
                  min={1}
                  value={form.hazard_id}
                  onChange={(event) => setForm({ ...form, hazard_id: event.target.value })}
                  required
                />
              </Field>
            ) : (
              <Field label="Audit finding ID" required>
                <Input
                  type="number"
                  min={1}
                  value={form.audit_finding_id}
                  onChange={(event) => setForm({ ...form, audit_finding_id: event.target.value })}
                  required
                />
              </Field>
            )}
          </div>
          <Field label="Title" required>
            <Input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              minLength={5}
              required
            />
          </Field>
          <Field label="Description" hint="Minimum 10 characters" required>
            <Textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              rows={3}
              minLength={10}
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Type" required>
              <Select
                value={form.action_type}
                onChange={(event) => setForm({ ...form, action_type: event.target.value })}
              >
                {actionTypes.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Owner" required>
              <Select
                value={form.owner_id}
                onChange={(event) => setForm({ ...form, owner_id: event.target.value })}
                required
              >
                <option value="">Select owner</option>
                {users.data?.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.full_name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Due date" required>
              <Input
                type="date"
                value={form.due_date}
                onChange={(event) => setForm({ ...form, due_date: event.target.value })}
                required
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createAction.isPending}>
              {createAction.isPending ? "Creating…" : "Create action"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export function VerifiedIcon() {
  return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
}
