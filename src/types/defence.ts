export type DefenceMode = 'OFFLINE' | 'RESEARCH' | 'DEFENCE' | 'LAB';

export type FindingSeverity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Info';

export type AgentNodeId =
  | 'dashboard'
  | 'coordinator'
  | 'scope'
  | 'assets'
  | 'logs'
  | 'vuln'
  | 'config'
  | 'kb'
  | 'risk'
  | 'approval'
  | 'recommendations'
  | 'report';

export type NodeRunStatus =
  | 'idle'
  | 'running'
  | 'complete'
  | 'blocked'
  | 'awaiting';

export interface AgentRoleSpec {
  id: AgentNodeId;
  code: string;
  name: string;
  tier: 'Entry' | 'Control' | 'Specialist' | 'Knowledge' | 'Governance' | 'Output';
  responsibility: string;
  inputs: string;
  outputs: string;
  boundary: string;
}

export interface ScopeRule {
  id: string;
  target: string;
  cidrOrHost: string;
  authorizationRef: string;
  allowedModes: DefenceMode[];
  expiresAt: string;
  active: boolean;
  notes: string;
}

export interface ScopeEvaluation {
  allowed: boolean;
  target: string;
  mode: DefenceMode;
  reason: string;
  authorizationRef: string;
  scopeId: string;
}

export interface SoftwarePackage {
  name: string;
  version: string;
}

export interface AssetRecord {
  id: string;
  hostname: string;
  osName: string;
  environment: string;
  packages: SoftwarePackage[];
  notes: string;
  updatedAt: string;
}

export interface AdvisoryEntry {
  cve: string;
  product: string;
  affectedLt: string;
  affectedGte?: string;
  severity: Exclude<FindingSeverity, 'Info'>;
  cvss: number;
  title: string;
  remediation: string;
  referenceUrl?: string;
}

export interface SecurityFinding {
  id: string;
  assessmentId: string;
  agent: 'Log Analysis' | 'Vulnerability Intelligence' | 'Configuration Audit';
  category: string;
  severity: FindingSeverity;
  title: string;
  detail: string;
  evidence: string;
  remediation: string;
  createdAt: string;
}

export type ApprovalStatus =
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'deferred';

export interface DefensiveRecommendation {
  id: string;
  assessmentId: string;
  findingId: string;
  title: string;
  actionSteps: string;
  rollbackSteps: string;
  impact: string;
  status: ApprovalStatus;
  reviewer: string;
  reviewNote: string;
  reviewedAt: string;
  createdAt: string;
}

export interface AssessmentRun {
  id: string;
  target: string;
  mode: DefenceMode;
  authorizationRef: string;
  status: 'blocked_by_scope' | 'awaiting_approval' | 'completed';
  riskScore: number;
  riskTier: Exclude<FindingSeverity, 'Info'>;
  severityCounts: Record<FindingSeverity, number>;
  summary: string;
  createdAt: string;
}

export interface AuditEntry {
  seq: number;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  outcome: string;
  details: string;
  prevHash: string;
  entryHash: string;
}

export interface DevelopmentPhase {
  phase: number;
  deliverable: string;
  status: 'Designed' | 'Complete (Core v1.0)' | 'In Progress' | 'Pending';
  notes: string;
}

export interface GuardCheckResult {
  statusCode: 200 | 400 | 403 | 429;
  rule: 'ok' | 'malformed_path' | 'indicator_hit' | 'agentic_burst';
  normalizedPath: string;
  effectiveIp: string;
  detail: string;
}
