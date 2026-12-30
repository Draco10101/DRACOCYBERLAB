export type LabSectionId =
  | 'overview'
  | 'modules'
  | 'tasks'
  | 'sessions'
  | 'movement'
  | 'scope'
  | 'safety'
  | 'assistant';

export type ProjectStatus = 'Planning' | 'Active' | 'Paused' | 'Done';

export type ModuleDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type ModuleStatus = 'Not Started' | 'In Progress' | 'Complete';

export type TaskStatus = 'To Do' | 'In Progress' | 'Done';

export type TaskPriority = 'Low' | 'Medium' | 'High';

export type MovementMode = '1D' | '2D' | '3D';

export type MovementCheckStatus =
  | 'Baseline'
  | 'In Range'
  | 'No Movement'
  | 'Reversed'
  | 'Below Min'
  | 'Exceeds Limit';

export interface MovementReading {
  id: string;
  objectLabel: string;
  mode: MovementMode;
  elapsedMs: number;
  x: number;
  y: number;
  z: number;
  unit: string;
  note: string;
  recordedAt: string;
}

export type ScopeLedgerStatus = 'blocked' | 'planned' | 'approved' | 'done';

export interface ScopeLedgerEntry {
  id: string;
  date: string;
  project: string;
  category: string;
  target: string;
  steps: string;
  result: string;
  status: ScopeLedgerStatus;
}

export interface LabProject {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
}

export interface LabModule {
  id: string;
  title: string;
  category: string;
  difficulty: ModuleDifficulty;
  status: ModuleStatus;
  notes: string;
}

export interface LabTask {
  id: string;
  title: string;
  project: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD or ''
}

export interface SessionLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  duration: string; // e.g., "45 min" or "1h 30m"
  module: string;
  learned: string;
  blockers: string;
}

export interface SafetyRule {
  id: string;
  text: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface CyberLabBackupPayload {
  app: 'DRACO10101 Cyber Lab Dashboard';
  version: 1;
  exportedAt: string;
  projects?: LabProject[];
  modules: LabModule[];
  tasks: LabTask[];
  sessionLogs: SessionLogEntry[];
  movementReadings?: MovementReading[];
  scopeLedger?: ScopeLedgerEntry[];
}
