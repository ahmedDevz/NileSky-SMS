import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { History, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { formatDateTime, humanize } from "@/lib/utils";

const entityTypes = [
  "safety_report",
  "hazard",
  "safety_action",
  "change_request",
  "spi",
  "audit",
  "audit_finding",
  "user",
  "department",
  "location",
  "app_setting",
];

export function AuditTrailPage() {
  const { hasPermission } = useAuth();
  const [entityType, setEntityType] = React.useState("");
  const [entityId, setEntityId] = React.useState("");
  const [action, setAction] = React.useState("");
  const [limit, setLimit] = React.useState("100");

  const auditLog = useQuery({
    queryKey: ["audit-log", entityType, entityId, action, limit],
    queryFn: () => api.auditLog.list({ entity_type: entityType, entity_id: entityId, action, limit: Number(limit) }),
    enabled: hasPermission("auditlog:read"),
  });

  if (!hasPermission("auditlog:read")) {
    return (
      <>
        <PageHeader title="Audit trail" />
        <ErrorState message="Your role cannot read the system audit trail." />
      </>
    );
  }

  const data = auditLog.data ?? [];

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Governance · Traceability"
        title="Audit trail"
        description="Every significant workflow event is recorded with actor, time and entity. Entries are append-only at the application layer."
      />

      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_120px_auto]">
            <Select value={entityType} onChange={(event) => setEntityType(event.target.value)}>
              <option value="">All entity types</option>
              {entityTypes.map((item) => (
                <option key={item} value={item}>
                  {humanize(item)}
                </option>
              ))}
            </Select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={entityId}
                onChange={(event) => setEntityId(event.target.value)}
                placeholder="Entity ID"
                className="pl-9"
              />
            </div>
            <Input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Action filter (e.g. risk)" />
            <Select value={limit} onChange={(event) => setLimit(event.target.value)}>
              {["50", "100", "250", "500"].map((value) => (
                <option key={value} value={value}>
                  Last {value}
                </option>
              ))}
            </Select>
            <Button
              variant="outline"
              onClick={() => {
                setEntityType("");
                setEntityId("");
                setAction("");
              }}
            >
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4 overflow-hidden">
        {auditLog.isLoading ? (
          <LoadingBlock />
        ) : auditLog.error ? (
          <div className="p-4">
            <ErrorState message={(auditLog.error as Error).message} onRetry={() => auditLog.refetch()} />
          </div>
        ) : data.length === 0 ? (
          <EmptyState title="No audit entries" description="No entries match the current filters." icon={History} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Summary</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(entry.created_at)}</TableCell>
                  <TableCell className="text-xs text-slate-700">{entry.actor_name}</TableCell>
                  <TableCell className="font-mono text-[11px] text-slate-600">{entry.action}</TableCell>
                  <TableCell className="text-[11px] text-slate-500">
                    {humanize(entry.entity_type)} · {entry.entity_id}
                  </TableCell>
                  <TableCell className="text-sm text-slate-700">{entry.summary}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
