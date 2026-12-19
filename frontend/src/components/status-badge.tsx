import { Lock } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { humanize } from "@/lib/utils";

const tones: Record<string, BadgeProps["variant"]> = {
  submitted: "primary",
  under_review: "warning",
  classified: "teal",
  rejected: "danger",
  open: "primary",
  under_assessment: "warning",
  mitigation_in_progress: "violet",
  mitigation_verified: "teal",
  residual_assessed: "violet",
  risk_accepted: "success",
  closed: "default",
  in_progress: "warning",
  evidence_submitted: "primary",
  verified: "success",
  cancelled: "default",
  draft: "default",
  authorized: "success",
  implemented: "teal",
  post_review_completed: "success",
  planned: "primary",
  active: "success",
  completed: "teal",
  published: "success",
  expired: "danger",
  scheduled: "primary",
  low: "success",
  medium: "warning",
  high: "danger",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant={tones[status] ?? "outline"} className={className}>
      {humanize(status)}
    </Badge>
  );
}

export function RiskBadge({ category, score }: { category?: string | null; score?: number | null }) {
  if (!category) return <Badge variant="outline">Not assessed</Badge>;
  return (
    <Badge variant={tones[category] ?? "outline"}>
      {humanize(category)}
      {score !== undefined && score !== null ? ` · ${score}` : ""}
    </Badge>
  );
}

export function ConfidentialBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <Badge variant="violet" title="Access restricted to the reporter and authorized safety personnel">
      <Lock className="h-3 w-3" />
      Confidential
    </Badge>
  );
}
