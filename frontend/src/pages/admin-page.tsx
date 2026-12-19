import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Database,
  FlaskConical,
  MapPin,
  Plus,
  ShieldCheck,
  UserCog,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, InlineAlert, LoadingBlock, PageHeader, Tabs } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { errorMessage, formatDate, humanize } from "@/lib/utils";

const roles = [
  "accountable_manager",
  "safety_manager",
  "safety_officer",
  "maintenance_manager",
  "department_supervisor",
  "compliance_manager",
  "training_manager",
  "technician",
  "auditor",
];

export function AdminPage() {
  const [tab, setTab] = React.useState("users");
  const { hasPermission } = useAuth();
  const canManageUsers = hasPermission("user:manage");
  const canManageOrg = hasPermission("department:manage");

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Administration · Governance"
        title="Administration"
        description="User accounts, roles, organisational structure and the demonstration dataset are managed here. Role changes are enforced by the backend."
      />
      <Card>
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "users", label: "Users & roles" },
              { value: "organization", label: "Organization" },
              { value: "data", label: "Data & settings" },
            ]}
          />
        </div>
        <CardContent className="p-4 sm:p-5">
          {tab === "users" ? <UsersSection canManage={canManageUsers} /> : null}
          {tab === "organization" ? <OrganizationSection canManage={canManageOrg} /> : null}
          {tab === "data" ? <DataSection canManage={canManageUsers} /> : null}
        </CardContent>
      </Card>
    </div>
  );
}

function UsersSection({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const users = useQuery({ queryKey: ["admin-users"], queryFn: api.admin.users, enabled: canManage });
  const departments = useQuery({ queryKey: ["departments"], queryFn: api.organization.departments });
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    email: "",
    full_name: "",
    password: "",
    role: "technician",
    department_id: "",
  });

  const create = useMutation({
    mutationFn: () =>
      api.admin.createUser({
        email: form.email,
        full_name: form.full_name,
        password: form.password,
        role: form.role,
        department_id: form.department_id ? Number(form.department_id) : null,
      }),
    onSuccess: () => {
      toast("success", "User created", "The account is active and can sign in.");
      setOpen(false);
      setForm({ email: "", full_name: "", password: "", role: "technician", department_id: "" });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error) => toast("error", "User not created", errorMessage(error)),
  });

  const update = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) => api.admin.updateUser(id, body),
    onSuccess: () => {
      toast("success", "User updated", "The account change was saved.");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error) => toast("error", "User not updated", errorMessage(error)),
  });

  if (!canManage) {
    return <InlineAlert tone="info">Your role cannot manage users. Ask the Accountable Manager for access.</InlineAlert>;
  }

  const data = users.data ?? [];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {data.length} accounts · {data.filter((user) => user.is_active).length} active
        </p>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" /> New user
        </Button>
      </div>
      {users.isLoading ? (
        <LoadingBlock />
      ) : users.error ? (
        <ErrorState message={(users.error as Error).message} onRetry={() => users.refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="No users" icon={UserRound} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((user) => (
              <TableRow key={user.id}>
                <TableCell>
                  <p className="flex items-center gap-1.5 font-medium text-slate-800">
                    {user.full_name}
                    {user.is_demo ? <Badge variant="violet">Demo</Badge> : null}
                  </p>
                  <p className="text-[11px] text-slate-400">{user.email}</p>
                </TableCell>
                <TableCell>
                  <Select
                    value={user.role}
                    className="h-8 w-44 text-xs"
                    onChange={(event) => update.mutate({ id: user.id, body: { role: event.target.value } })}
                  >
                    {roles.map((role) => (
                      <option key={role} value={role}>
                        {humanize(role)}
                      </option>
                    ))}
                  </Select>
                </TableCell>
                <TableCell className="text-xs text-slate-600">{user.department_name ?? "—"}</TableCell>
                <TableCell>
                  <StatusBadge status={user.is_active ? "active" : "cancelled"} />
                </TableCell>
                <TableCell className="text-xs text-slate-500">{formatDate(user.created_at)}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => update.mutate({ id: user.id, body: { is_active: !user.is_active } })}
                  >
                    {user.is_active ? "Deactivate" : "Activate"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={open} onOpenChange={setOpen} title="Create a user account" className="max-w-xl">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required>
              <Input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} minLength={2} required />
            </Field>
            <Field label="Email" required>
              <Input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
            </Field>
            <Field label="Initial password" hint="Minimum 8 characters" required>
              <Input type="text" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength={8} required />
            </Field>
            <Field label="Role" required>
              <Select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {humanize(role)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Department">
            <Select value={form.department_id} onChange={(event) => setForm({ ...form, department_id: event.target.value })}>
              <option value="">No department</option>
              {departments.data?.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              Create user
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function OrganizationSection({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const departments = useQuery({ queryKey: ["departments"], queryFn: api.organization.departments });
  const locations = useQuery({ queryKey: ["locations"], queryFn: api.organization.locations });
  const [deptOpen, setDeptOpen] = React.useState(false);
  const [locOpen, setLocOpen] = React.useState(false);
  const [deptForm, setDeptForm] = React.useState({ code: "", name: "", description: "" });
  const [locForm, setLocForm] = React.useState({ code: "", name: "", location_type: "hangar", description: "" });

  const createDept = useMutation({
    mutationFn: () => api.admin.createDepartment(deptForm),
    onSuccess: () => {
      toast("success", "Department created", "The organisational unit was added.");
      setDeptOpen(false);
      setDeptForm({ code: "", name: "", description: "" });
      queryClient.invalidateQueries({ queryKey: ["departments"] });
    },
    onError: (error) => toast("error", "Department not created", errorMessage(error)),
  });
  const createLoc = useMutation({
    mutationFn: () => api.admin.createLocation(locForm),
    onSuccess: () => {
      toast("success", "Location created", "The location was added.");
      setLocOpen(false);
      setLocForm({ code: "", name: "", location_type: "hangar", description: "" });
      queryClient.invalidateQueries({ queryKey: ["locations"] });
    },
    onError: (error) => toast("error", "Location not created", errorMessage(error)),
  });

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="shadow-none">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-slate-400" /> Departments
            </CardTitle>
            <CardDescription>{departments.data?.length ?? 0} organisational units</CardDescription>
          </div>
          {canManage ? (
            <Button size="sm" variant="outline" onClick={() => setDeptOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="pt-0">
          {departments.isLoading ? (
            <LoadingBlock />
          ) : (
            <div className="divide-y divide-slate-100">
              {(departments.data ?? []).map((department) => (
                <div key={department.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{department.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {department.code}
                      {department.description ? ` · ${department.description}` : ""}
                    </p>
                  </div>
                  {department.is_demo ? <Badge variant="violet">Demo</Badge> : null}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400" /> Locations
            </CardTitle>
            <CardDescription>{locations.data?.length ?? 0} facilities</CardDescription>
          </div>
          {canManage ? (
            <Button size="sm" variant="outline" onClick={() => setLocOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="pt-0">
          {locations.isLoading ? (
            <LoadingBlock />
          ) : (
            <div className="divide-y divide-slate-100">
              {(locations.data ?? []).map((location) => (
                <div key={location.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{location.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {location.code} · {humanize(location.location_type)}
                    </p>
                  </div>
                  {location.is_demo ? <Badge variant="violet">Demo</Badge> : null}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={deptOpen} onOpenChange={setDeptOpen} title="Add department">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            createDept.mutate();
          }}
        >
          <Field label="Code" required>
            <Input value={deptForm.code} onChange={(event) => setDeptForm({ ...deptForm, code: event.target.value })} minLength={2} maxLength={20} required />
          </Field>
          <Field label="Name" required>
            <Input value={deptForm.name} onChange={(event) => setDeptForm({ ...deptForm, name: event.target.value })} minLength={2} required />
          </Field>
          <Field label="Description">
            <Textarea value={deptForm.description} onChange={(event) => setDeptForm({ ...deptForm, description: event.target.value })} rows={2} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setDeptOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createDept.isPending}>
              Add department
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={locOpen} onOpenChange={setLocOpen} title="Add location">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            createLoc.mutate();
          }}
        >
          <Field label="Code" required>
            <Input value={locForm.code} onChange={(event) => setLocForm({ ...locForm, code: event.target.value })} minLength={2} maxLength={20} required />
          </Field>
          <Field label="Name" required>
            <Input value={locForm.name} onChange={(event) => setLocForm({ ...locForm, name: event.target.value })} minLength={2} required />
          </Field>
          <Field label="Type" required>
            <Input value={locForm.location_type} onChange={(event) => setLocForm({ ...locForm, location_type: event.target.value })} minLength={2} required />
          </Field>
          <Field label="Description">
            <Textarea value={locForm.description} onChange={(event) => setLocForm({ ...locForm, description: event.target.value })} rows={2} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setLocOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createLoc.isPending}>
              Add location
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function DataSection({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: ["admin-settings"], queryFn: api.admin.settings, enabled: canManage });

  const loadDemo = useMutation({
    mutationFn: api.admin.loadDemoData,
    onSuccess: () => {
      toast("success", "Demonstration data loaded", "Fictional records are now available across the SMS.");
      queryClient.invalidateQueries();
    },
    onError: (error) => toast("error", "Demonstration data not loaded", errorMessage(error)),
  });

  if (!canManage) {
    return <InlineAlert tone="info">Only the Accountable Manager can view data settings.</InlineAlert>;
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-slate-400" /> Dataset
          </CardTitle>
          <CardDescription>Demonstration and clean modes are non-destructive.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {settings.isLoading ? (
            <LoadingBlock />
          ) : settings.error ? (
            <ErrorState message={(settings.error as Error).message} onRetry={() => settings.refetch()} />
          ) : settings.data ? (
            <>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="text-slate-600">Active data mode</span>
                <Badge variant={settings.data.data_mode === "demo" ? "violet" : "outline"}>
                  {humanize(settings.data.data_mode)}
                </Badge>
              </div>
              <div className="flex items-center justify-between px-3">
                <span className="text-slate-600">Operational records</span>
                <span className="font-semibold text-slate-900">{settings.data.operational_records}</span>
              </div>
              <div className="flex items-center justify-between px-3">
                <span className="text-slate-600">Demonstration records</span>
                <span className="font-semibold text-slate-900">{settings.data.demo_records}</span>
              </div>
              <div className="flex items-center justify-between px-3">
                <span className="text-slate-600">Demonstration users</span>
                <span className="font-semibold text-slate-900">{settings.data.demo_users}</span>
              </div>
              <div className="border-t border-slate-100 pt-3">
                {settings.data.demo_available ? (
                  <>
                    <InlineAlert tone="info">
                      The database contains no operational records. Fictional demonstration data can be loaded safely.
                    </InlineAlert>
                    <Button
                      className="mt-3 w-full"
                      variant="outline"
                      onClick={() => loadDemo.mutate()}
                      disabled={loadDemo.isPending}
                    >
                      <FlaskConical className="h-4 w-4" />
                      {loadDemo.isPending ? "Loading demonstration data…" : "Load demonstration data"}
                    </Button>
                  </>
                ) : (
                  <InlineAlert tone="warning">
                    Demonstration data cannot be loaded because operational records already exist. Nothing has been
                    deleted or overwritten. This prototype has no wipe function.
                  </InlineAlert>
                )}
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-400" /> Record counts
          </CardTitle>
          <CardDescription>Live counts from the database</CardDescription>
        </CardHeader>
        <CardContent>
          {settings.data ? (
            <div className="divide-y divide-slate-100">
              {Object.entries(settings.data.counts).map(([name, count]) => (
                <div key={name} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-600">{humanize(name)}</span>
                  <span className="font-semibold text-slate-900">{count}</span>
                </div>
              ))}
            </div>
          ) : (
            <LoadingBlock />
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCog className="h-4 w-4 text-slate-400" /> Non-destructive operation
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-slate-600">
          <p>
            NileSky SMS never deletes operational records or Docker volumes from the application. Demonstration data can
            only be loaded into an empty database. Seed reruns are idempotent: when operational records already exist,
            seeding reports that it was skipped.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
