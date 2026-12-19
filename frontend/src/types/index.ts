export type Role =
  | "accountable_manager"
  | "safety_manager"
  | "safety_officer"
  | "maintenance_manager"
  | "department_supervisor"
  | "compliance_manager"
  | "training_manager"
  | "technician"
  | "auditor";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  role_label: string;
  department_id: number | null;
  department_name: string | null;
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface Me extends User {
  permissions: string[];
}

export interface UserBrief {
  id: number;
  full_name: string;
  role: string;
  role_label: string;
  department_name: string | null;
}

export interface Department {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  is_demo: boolean;
}

export interface Location {
  id: number;
  code: string;
  name: string;
  location_type: string;
  description?: string | null;
  is_demo: boolean;
}

export interface HazardBrief {
  id: number;
  reference: string;
  title: string;
  status: string;
}

export interface Report {
  id: number;
  reference: string;
  title: string;
  description: string;
  category: string;
  department_id: number;
  department_name: string;
  location_id: number | null;
  location_name: string | null;
  is_confidential: boolean;
  reporter_id: number;
  reporter_name: string;
  status: string;
  disposition: string | null;
  reviewer_id: number | null;
  reviewer_name: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
  linked_hazards: HazardBrief[];
}

export interface RiskSnapshot {
  id: number;
  assessment_type: "initial" | "residual";
  likelihood: number;
  severity: number;
  risk_score: number;
  risk_category: "low" | "medium" | "high";
  assessment_date: string;
  assessor_name: string;
  rationale: string;
}

export interface Acceptance {
  id: number;
  hazard_id: number;
  assessment_id: number;
  accepted_by_id: number;
  accepted_by_name: string;
  justification: string;
  accepted_at: string;
}

export interface LinkedReport {
  id: number;
  reference: string;
  title: string;
  status: string;
  is_confidential: boolean;
  reporter_name: string;
}

export interface Hazard {
  id: number;
  reference: string;
  title: string;
  description: string;
  category: string;
  department_id: number;
  department_name: string;
  location_id: number | null;
  location_name: string | null;
  status: string;
  created_by_id: number;
  created_by_name: string;
  closed_at: string | null;
  closure_notes: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
  initial_risk: RiskSnapshot | null;
  residual_risk: RiskSnapshot | null;
  action_count: number;
  open_action_count: number;
  linked_reports?: LinkedReport[];
  acceptances?: Acceptance[];
}

export interface Assessment {
  id: number;
  hazard_id: number;
  assessment_type: "initial" | "residual";
  likelihood: number;
  severity: number;
  risk_score: number;
  risk_category: "low" | "medium" | "high";
  assessor_id: number;
  assessor_name: string;
  assessment_date: string;
  rationale: string;
  created_at: string;
}

export interface MatrixCell {
  likelihood: number;
  severity: number;
  risk_score: number;
  risk_category: "low" | "medium" | "high";
}

export interface RiskCriteria {
  likelihood_scale: { value: number; label: string; description: string }[];
  severity_scale: { value: number; label: string; description: string }[];
  thresholds: { category: string; min: number; max: number; label: string }[];
  matrix: MatrixCell[];
  note: string;
}

export interface SafetyAction {
  id: number;
  reference: string;
  hazard_id: number | null;
  hazard_reference: string | null;
  audit_finding_id: number | null;
  title: string;
  description: string;
  action_type: string;
  owner_id: number;
  owner_name: string;
  due_date: string;
  status: string;
  progress: number;
  evidence_summary: string | null;
  evidence_reference: string | null;
  created_by_id: number;
  verified_by_id: number | null;
  verified_by_name: string | null;
  verified_at: string | null;
  verification_notes: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  is_overdue: boolean;
  is_demo: boolean;
}

export interface LinkedHazard extends HazardBrief {
  has_initial_assessment: boolean;
  initial_risk_category: string | null;
}

export interface ChangeRequest {
  id: number;
  reference: string;
  title: string;
  description: string;
  change_type: string;
  affected_areas: string;
  safety_impact: string;
  requested_by_id: number;
  requested_by_name: string;
  department_id: number;
  department_name: string;
  status: string;
  authorized_by_id: number | null;
  authorized_by_name: string | null;
  authorization_notes: string | null;
  authorized_at: string | null;
  implementation_notes: string | null;
  implemented_at: string | null;
  post_review_notes: string | null;
  post_review_date: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
  linked_hazards: LinkedHazard[];
}

export interface Measurement {
  id: number;
  spi_id: number;
  period: string;
  value: number;
  notes: string | null;
  recorded_by_id: number;
  recorded_by_name: string;
  recorded_at: string;
  is_demo: boolean;
}

export interface SPI {
  id: number;
  code: string;
  name: string;
  definition: string;
  formula: string;
  unit: string;
  data_source: string;
  frequency: string;
  owner_id: number;
  owner_name: string;
  target_value: number | null;
  direction: string;
  is_active: boolean;
  is_demo: boolean;
  latest_value: number | null;
  latest_period: string | null;
  target_status: string;
  measurements: Measurement[];
}

export interface Finding {
  id: number;
  audit_id: number;
  description: string;
  severity: string;
  status: string;
  corrective_action_id: number | null;
  created_at: string;
  is_demo: boolean;
}

export interface Audit {
  id: number;
  reference: string;
  title: string;
  scope: string;
  scheduled_date: string;
  completed_date: string | null;
  auditor_id: number;
  auditor_name: string;
  status: string;
  summary: string | null;
  is_demo: boolean;
  created_at: string;
  findings: Finding[];
}

export interface Bulletin {
  id: number;
  title: string;
  summary: string;
  content: string;
  category: string;
  status: string;
  published_by_id: number | null;
  published_by_name: string | null;
  published_at: string | null;
  created_at: string;
  is_demo: boolean;
}

export interface Campaign {
  id: number;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  status: string;
  owner_id: number;
  owner_name: string;
  created_at: string;
  is_demo: boolean;
}

export interface Training {
  id: number;
  user_id: number;
  user_name: string;
  course_name: string;
  provider: string | null;
  completed_at: string | null;
  expiry_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  is_demo: boolean;
}

export interface AuditLogEntry {
  id: number;
  actor_id: number | null;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface DashboardData {
  data_mode: string;
  is_demo_data_present: boolean;
  kpis: {
    total_reports: number;
    pending_report_reviews: number;
    open_hazards: number;
    high_risk_hazards: number;
    pending_actions: number;
    overdue_actions: number;
  };
  reports_trend: { month: string; label: string; count: number }[];
  risk_distribution: { category: string; count: number }[];
  spi_summary: {
    total: number;
    on_target: number;
    off_target: number;
    indicators: {
      id: number;
      code: string;
      name: string;
      unit: string;
      latest_value: number | null;
      latest_period: string | null;
      target_value: number | null;
      target_status: string;
    }[];
  };
  recent_activities: {
    id: number;
    action: string;
    title: string;
    actor: string;
    timestamp: string;
    entity_type: string;
    entity_id: string;
  }[];
}

export interface AdminSettings {
  data_mode: string;
  operational_records: number;
  demo_records: number;
  demo_available: boolean;
  demo_users: number;
  counts: Record<string, number>;
}
