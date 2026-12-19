import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap, Megaphone, Newspaper, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Tabs } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { errorMessage, formatDate, formatDateTime, humanize, todayISO } from "@/lib/utils";

const bulletinCategories = ["safety_alert", "bulletin", "lesson_learned"];
const campaignStatuses = ["planned", "active", "completed"];

export function PromotionPage() {
  const [tab, setTab] = React.useState("bulletins");
  const { hasPermission } = useAuth();
  const canManage = hasPermission("promotion:manage");

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Component 4 · Safety promotion"
        title="Safety promotion"
        description="Safety alerts, lessons learned, campaigns and training records build and sustain safety awareness across the organisation."
      />
      <Card>
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "bulletins", label: "Bulletins & alerts" },
              { value: "campaigns", label: "Campaigns" },
              { value: "training", label: "Training records" },
            ]}
          />
        </div>
        <CardContent className="p-4 sm:p-5">
          {tab === "bulletins" ? <BulletinsSection canManage={canManage} /> : null}
          {tab === "campaigns" ? <CampaignsSection canManage={canManage} /> : null}
          {tab === "training" ? <TrainingSection canManage={canManage} /> : null}
        </CardContent>
      </Card>
    </div>
  );
}

function BulletinsSection({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const bulletins = useQuery({ queryKey: ["bulletins"], queryFn: api.promotion.bulletins });
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ title: "", summary: "", content: "", category: "safety_alert", publish: true });

  const create = useMutation({
    mutationFn: () => api.promotion.createBulletin(form),
    onSuccess: () => {
      toast("success", "Bulletin created", form.publish ? "It is published to the organisation." : "Saved as a draft.");
      setOpen(false);
      setForm({ title: "", summary: "", content: "", category: "safety_alert", publish: true });
      queryClient.invalidateQueries({ queryKey: ["bulletins"] });
    },
    onError: (error) => toast("error", "Bulletin not created", errorMessage(error)),
  });
  const publish = useMutation({
    mutationFn: (id: number) => api.promotion.publishBulletin(id),
    onSuccess: () => {
      toast("success", "Bulletin published", "It is now visible to all users.");
      queryClient.invalidateQueries({ queryKey: ["bulletins"] });
    },
    onError: (error) => toast("error", "Bulletin not published", errorMessage(error)),
  });

  const data = bulletins.data ?? [];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">{data.filter((item) => item.status === "published").length} published bulletins</p>
        {canManage ? (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New bulletin
          </Button>
        ) : null}
      </div>
      {bulletins.isLoading ? (
        <LoadingBlock />
      ) : bulletins.error ? (
        <ErrorState message={(bulletins.error as Error).message} onRetry={() => bulletins.refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="No bulletins" description="Publish safety alerts and lessons learned here." icon={Newspaper} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.map((bulletin) => (
            <Card key={bulletin.id} className="shadow-none">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-sm">{bulletin.title}</CardTitle>
                  <StatusBadge status={bulletin.status} />
                </div>
                <CardDescription className="flex items-center gap-2 text-[11px]">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                    {humanize(bulletin.category)}
                  </span>
                  {bulletin.published_at ? formatDateTime(bulletin.published_at) : "Not published"}
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm">
                <p className="font-medium text-slate-700">{bulletin.summary}</p>
                <p className="mt-1 whitespace-pre-wrap text-[13px] text-slate-500">{bulletin.content}</p>
                {canManage && bulletin.status === "draft" ? (
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => publish.mutate(bulletin.id)}>
                    Publish
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen} title="New safety bulletin" className="max-w-2xl">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <Field label="Title" required>
            <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} minLength={5} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" required>
              <Select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {bulletinCategories.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Publish immediately">
              <Select value={form.publish ? "yes" : "no"} onChange={(event) => setForm({ ...form, publish: event.target.value === "yes" })}>
                <option value="yes">Publish now</option>
                <option value="no">Save as draft</option>
              </Select>
            </Field>
          </div>
          <Field label="Summary" hint="Minimum 10 characters" required>
            <Textarea value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} rows={2} minLength={10} required />
          </Field>
          <Field label="Content" hint="Minimum 20 characters" required>
            <Textarea value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} rows={4} minLength={20} required />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              Create bulletin
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function CampaignsSection({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const campaigns = useQuery({ queryKey: ["campaigns"], queryFn: api.promotion.campaigns });
  const users = useQuery({ queryKey: ["assignable-users"], queryFn: api.users.assignable, enabled: canManage });
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    title: "",
    description: "",
    start_date: todayISO(),
    end_date: todayISO(),
    owner_id: "",
    status: "planned",
  });

  React.useEffect(() => {
    if (users.data?.length && !form.owner_id) {
      setForm((current) => ({ ...current, owner_id: String(users.data[0].id) }));
    }
  }, [users.data, form.owner_id]);

  const create = useMutation({
    mutationFn: () =>
      api.promotion.createCampaign({
        ...form,
        owner_id: Number(form.owner_id),
      }),
    onSuccess: () => {
      toast("success", "Campaign created", "The safety campaign is now tracked.");
      setOpen(false);
      setForm((current) => ({ ...current, title: "", description: "" }));
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
    },
    onError: (error) => toast("error", "Campaign not created", errorMessage(error)),
  });
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => api.promotion.updateCampaignStatus(id, status),
    onSuccess: () => {
      toast("success", "Campaign updated", "The campaign status was changed.");
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
    },
    onError: (error) => toast("error", "Campaign not updated", errorMessage(error)),
  });

  const data = campaigns.data ?? [];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">{data.filter((item) => item.status === "active").length} active campaigns</p>
        {canManage ? (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New campaign
          </Button>
        ) : null}
      </div>
      {campaigns.isLoading ? (
        <LoadingBlock />
      ) : campaigns.error ? (
        <ErrorState message={(campaigns.error as Error).message} onRetry={() => campaigns.refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="No campaigns" description="Create a safety campaign to focus attention on a theme." icon={Megaphone} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Campaign</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Status</TableHead>
              {canManage ? <TableHead>Update</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((campaign) => (
              <TableRow key={campaign.id}>
                <TableCell>
                  <p className="font-medium text-slate-800">{campaign.title}</p>
                  <p className="text-[11px] text-slate-400">{campaign.description}</p>
                </TableCell>
                <TableCell className="text-xs text-slate-600">{campaign.owner_name}</TableCell>
                <TableCell className="text-xs text-slate-600">
                  {formatDate(campaign.start_date)} – {formatDate(campaign.end_date)}
                </TableCell>
                <TableCell>
                  <StatusBadge status={campaign.status} />
                </TableCell>
                {canManage ? (
                  <TableCell>
                    <Select
                      value={campaign.status}
                      onChange={(event) => setStatus.mutate({ id: campaign.id, status: event.target.value })}
                      className="h-8 w-32 text-xs"
                    >
                      {campaignStatuses.map((item) => (
                        <option key={item} value={item}>
                          {humanize(item)}
                        </option>
                      ))}
                    </Select>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={open} onOpenChange={setOpen} title="New safety campaign" className="max-w-xl">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <Field label="Title" required>
            <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} minLength={5} required />
          </Field>
          <Field label="Description" hint="Minimum 10 characters" required>
            <Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={3} minLength={10} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" required>
              <Input type="date" value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} required />
            </Field>
            <Field label="End date" required>
              <Input type="date" value={form.end_date} onChange={(event) => setForm({ ...form, end_date: event.target.value })} required />
            </Field>
            <Field label="Owner" required>
              <Select value={form.owner_id} onChange={(event) => setForm({ ...form, owner_id: event.target.value })} required>
                {users.data?.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.full_name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Status" required>
              <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                {campaignStatuses.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              Create campaign
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function TrainingSection({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const training = useQuery({ queryKey: ["training"], queryFn: api.promotion.training });
  const users = useQuery({ queryKey: ["assignable-users"], queryFn: api.users.assignable, enabled: canManage });
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    user_id: "",
    course_name: "",
    provider: "",
    completed_at: todayISO(),
    expiry_date: "",
    notes: "",
  });

  React.useEffect(() => {
    if (users.data?.length && !form.user_id) {
      setForm((current) => ({ ...current, user_id: String(users.data[0].id) }));
    }
  }, [users.data, form.user_id]);

  const create = useMutation({
    mutationFn: () =>
      api.promotion.createTraining({
        user_id: Number(form.user_id),
        course_name: form.course_name,
        provider: form.provider || null,
        completed_at: form.completed_at || null,
        expiry_date: form.expiry_date || null,
        notes: form.notes || null,
      }),
    onSuccess: () => {
      toast("success", "Training recorded", "The training record was added.");
      setOpen(false);
      setForm((current) => ({ ...current, course_name: "", provider: "", notes: "" }));
      queryClient.invalidateQueries({ queryKey: ["training"] });
    },
    onError: (error) => toast("error", "Training not recorded", errorMessage(error)),
  });

  const data = training.data ?? [];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">{data.length} training records</p>
        {canManage ? (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Record training
          </Button>
        ) : null}
      </div>
      {training.isLoading ? (
        <LoadingBlock />
      ) : training.error ? (
        <ErrorState message={(training.error as Error).message} onRetry={() => training.refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="No training records" description="Record safety training completion and expiry." icon={GraduationCap} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Completed</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((record) => (
              <TableRow key={record.id}>
                <TableCell className="text-sm text-slate-800">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-slate-400" /> {record.user_name}
                  </span>
                </TableCell>
                <TableCell className="text-sm text-slate-700">{record.course_name}</TableCell>
                <TableCell className="text-xs text-slate-600">{record.provider ?? "—"}</TableCell>
                <TableCell className="text-xs text-slate-600">{formatDate(record.completed_at)}</TableCell>
                <TableCell className="text-xs text-slate-600">{formatDate(record.expiry_date)}</TableCell>
                <TableCell>
                  <StatusBadge status={record.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={open} onOpenChange={setOpen} title="Record safety training" className="max-w-xl">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <Field label="Person" required>
            <Select value={form.user_id} onChange={(event) => setForm({ ...form, user_id: event.target.value })} required>
              {users.data?.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.full_name} · {owner.role_label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Course name" required>
            <Input value={form.course_name} onChange={(event) => setForm({ ...form, course_name: event.target.value })} minLength={3} required />
          </Field>
          <Field label="Provider">
            <Input value={form.provider} onChange={(event) => setForm({ ...form, provider: event.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Completed date">
              <Input type="date" value={form.completed_at} onChange={(event) => setForm({ ...form, completed_at: event.target.value })} />
            </Field>
            <Field label="Expiry date">
              <Input type="date" value={form.expiry_date} onChange={(event) => setForm({ ...form, expiry_date: event.target.value })} />
            </Field>
          </div>
          <Field label="Notes">
            <Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} rows={2} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              Record training
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
