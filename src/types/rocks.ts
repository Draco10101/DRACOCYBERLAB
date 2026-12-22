export type RocksPhase =
  | 'Planning & Content'
  | 'Infrastructure & Domain'
  | 'Design & Development'
  | 'Security & QA'
  | 'Launch';

export type RocksTaskStatus = 'Pending' | 'In Progress' | 'Blocked' | 'Done';

export type RocksPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type RocksPageKey =
  | 'Home'
  | 'Services'
  | 'About'
  | 'Contact'
  | 'Security/DRACO10101';

export type RocksCurrency = 'ZAR' | 'USD';

export type RocksSource = 'gemini' | 'fallback';

export type AssistantConnectionState =
  | 'checking'
  | 'online'
  | 'offline'
  | 'unconfigured'
  | 'rate_limited'
  | 'timed_out'
  | 'error';

export interface RocksTask {
  id: string;
  title: string;
  phase: RocksPhase;
  description: string;
  status: RocksTaskStatus;
  priority: RocksPriority;
  effortEstimate: string;
  notes: string;
  updatedAt: string;
  rank?: number;
  quickWin?: boolean;
  triageSource?: RocksSource;
}

export interface TriageRecommendation {
  taskId: string;
  rank: number;
  priority: RocksPriority;
  effortEstimate: string;
  quickWin: boolean;
  blockerNote: string;
  nextAction: string;
}

export interface TriageResult {
  summary: string;
  recommendedOrder: TriageRecommendation[];
  criticalPath: string[];
  source: RocksSource;
  notice?: string;
  generatedAt: string;
}

export interface DiagnosticsInput {
  deviceLabel: string;
  machineType: string;
  os: string;
  symptoms: string;
  observations: string;
}

export interface DiagnosticsSummary {
  rootCauseSummary: string;
  severity: RocksPriority;
  estimatedTurnaround: string;
  repairSteps: string[];
  clientExplanation: string;
  hardeningRecommendation: string;
}

export interface DiagnosticsRecord {
  id: string;
  input: DiagnosticsInput;
  summary: DiagnosticsSummary;
  source: RocksSource;
  notice?: string;
  createdAt: string;
}

export interface QuoteLineItem {
  id: string;
  label: string;
  quantity: number;
  unitPrice: number;
}

export interface QuoteInput {
  clientName: string;
  serviceType: string;
  scopeNotes: string;
  partsNotes: string;
  currency: RocksCurrency;
  urgency: 'Standard' | 'Priority' | 'Urgent';
  laborHours: number;
  warrantyIncluded: boolean;
}

export interface QuoteDraft {
  id: string;
  clientName: string;
  serviceType: string;
  currency: RocksCurrency;
  headline: string;
  turnaround: string;
  lineItems: QuoteLineItem[];
  assumptions: string[];
  exclusions: string[];
  clientMessage: string;
  source: RocksSource;
  notice?: string;
  createdAt: string;
}

export interface PageCopySection {
  heading: string;
  body: string;
}

export interface PageCopyDraft {
  page: RocksPageKey;
  tone: string;
  audience: string;
  notes: string;
  headline: string;
  subheadline: string;
  sections: PageCopySection[];
  primaryCta: string;
  metaDescription: string;
  source: RocksSource;
  notice?: string;
  updatedAt: string;
}

export interface RocksApiResult<T> {
  data: T;
  source: RocksSource;
  statusState: AssistantConnectionState;
  notice?: string;
}
