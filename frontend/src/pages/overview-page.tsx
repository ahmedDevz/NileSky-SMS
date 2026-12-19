import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock3,
  ListChecks,
  Plus,
  ShieldAlert,
  Target,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Progress } from "@/components/ui/misc";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/services/api";
import { formatDateTime, formatNumber, humanize } from "@/lib/utils";

const riskColors: Record<string, string> = {
  low: "#10b981",
  medium: "#f59e0b",
  high: "#ef4444",
};

export function OverviewPage() {
  const query = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => api.dashboard.summary(),
    refetchInterval: 120_000,
  });

  if (query.isLoading) return <LoadingBlock label="Building your safety overview…" />;
  if (query.error) {
    return (
      <>
        <PageHeader title="Safety overview" description="Live safety performance across the organization." />
        <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
      </>
    );
  }

  const data = query.data!;
  const kpis = [
    {
      label: "Total safety reports",
      value: data.kpis.total_reports,
      hint: `${data.kpis.pending_report_reviews} awaiting review`,
      icon: ClipboardList,
      tone: "text-blue-700 bg-blue-50",
    },
    {
      label: "Open hazards",
      value: data.kpis.open_hazards,
      hint: "Across all active stages",
      icon: ShieldAlert,
      tone: "text-violet-700 bg-violet-50",
    },
    {
      label: "High-risk hazards",
      value: data.kpis.high_risk_hazards,
      hint: "Latest assessment in high band",
      icon: AlertTriangle,
      tone: "text-red-700 bg-red-50",
    },
    {
      label: "Pending safety actions",
      value: data.kpis.pending_actions,
      hint: `${data.kpis.overdue_actions} overdue`,
      icon: ListChecks,
      tone: "text-amber-700 bg-amber-50",
    },
  ];

  const hasRiskData = data.risk_distribution.some((item) => item.count > 0);
  const riskChart = ["low", "medium", "high"].map((category) => ({
    category,
    label: humanize(category),
    count: data.risk_distribution.find((item) => item.category === category)?.count ?? 0,
    color: riskColors[category],
  }));

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Safety Management System"
        title="Safety overview"
        description="Database-driven indicators across reporting, hazards, risk and safety actions. All values update from live records."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/hazards">
                <ShieldAlert className="h-4 w-4" /> Hazard register
              </Link>
            </Button>
            <Button asChild>
              <Link to="/reports?new=1">
                <Plus className="h-4 w-4" /> New safety report
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{kpi.label}</p>
                  <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
                    {formatNumber(kpi.value)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{kpi.hint}</p>
                </div>
                <div className={`rounded-lg p-2.5 ${kpi.tone}`}>
                  <kpi.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Reporting activity</CardTitle>
              <CardDescription>Safety reports recorded over the last six months</CardDescription>
            </div>
            <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Live query
            </span>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.reports_trend} margin={{ top: 8, left: -18, right: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="reportFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#217aeb" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#217aeb" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, borderColor: "#e2e8f0", fontSize: 12 }}
                    labelStyle={{ fontWeight: 600, color: "#0f172a" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="Reports"
                    stroke="#1a63d8"
                    strokeWidth={2}
                    fill="url(#reportFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Latest risk profile</CardTitle>
            <CardDescription>Latest assessment for each open hazard</CardDescription>
          </CardHeader>
          <CardContent>
            {!hasRiskData ? (
              <EmptyState
                title="No assessed hazards"
                description="Risk distribution will appear once hazards are assessed."
                icon={Target}
              />
            ) : (
              <>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={riskChart}
                        dataKey="count"
                        nameKey="label"
                        innerRadius={48}
                        outerRadius={70}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {riskChart.map((entry) => (
                          <Cell key={entry.category} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, borderColor: "#e2e8f0", fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2">
                  {riskChart.map((entry) => (
                    <div key={entry.category} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-slate-600">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                        {entry.label} risk
                      </span>
                      <span className="font-semibold text-slate-900">{entry.count}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Safety performance indicators</CardTitle>
              <CardDescription>
                {data.spi_summary.on_target} on target · {data.spi_summary.off_target} off target ·{" "}
                {data.spi_summary.total} active
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/assurance">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.spi_summary.indicators.length === 0 ? (
              <EmptyState title="No indicators configured" icon={Activity} />
            ) : (
              data.spi_summary.indicators.slice(0, 5).map((spi) => {
                const progress =
                  spi.target_value && spi.latest_value !== null
                    ? Math.min((spi.latest_value / spi.target_value) * 100, 100)
                    : 0;
                return (
                  <div key={spi.id} className="flex items-center gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-800">{spi.name}</p>
                          <p className="text-[11px] text-slate-400">
                            {spi.code} · {spi.latest_period ?? "No measurement"}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-semibold text-slate-900">
                            {spi.latest_value !== null ? formatNumber(spi.latest_value, 1) : "—"}{" "}
                            <span className="text-[10px] font-normal text-slate-400">{spi.unit}</span>
                          </p>
                          <StatusBadge status={spi.target_status} />
                        </div>
                      </div>
                      <Progress value={progress} className="mt-2" />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent safety activity</CardTitle>
            <CardDescription>Latest recorded decisions and events</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {data.recent_activities.length === 0 ? (
              <EmptyState title="No activity yet" icon={Clock3} />
            ) : (
              <div className="space-y-0">
                {data.recent_activities.slice(0, 6).map((activity, index) => (
                  <div key={`${activity.id}-${index}`} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < Math.min(data.recent_activities.length, 6) - 1 ? (
                      <span className="absolute left-[7px] top-4 h-full w-px bg-slate-200" />
                    ) : null}
                    <span className="relative mt-1.5 h-[15px] w-[15px] shrink-0 rounded-full border-2 border-white bg-primary-100 ring-1 ring-primary-200">
                      <span className="absolute inset-[3px] rounded-full bg-primary-600" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium leading-relaxed text-slate-700">{activity.title}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {activity.actor} · {formatDateTime(activity.timestamp)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {[
          { to: "/reports", icon: ClipboardList, title: "Review reports", text: "Classify submissions and identify hazards." },
          { to: "/actions", icon: ListChecks, title: "Verify actions", text: "Check evidence and close out mitigation." },
          { to: "/assurance", icon: CheckCircle2, title: "Safety assurance", text: "Monitor indicators, audits and findings." },
        ].map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card transition-colors hover:border-primary-200 hover:bg-primary-50/30"
          >
            <div className="rounded-lg bg-slate-100 p-2 text-slate-600 group-hover:bg-primary-100 group-hover:text-primary-700">
              <item.icon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">{item.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">{item.text}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
