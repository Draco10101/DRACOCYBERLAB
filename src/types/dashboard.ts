export type WorkingMode = 'ENGINEER' | 'RESEARCH' | 'BUILDER' | 'ADMIN';

export type ProjectStatus = 'Active' | 'Paused' | 'Archived';
export type ProjectPlatform =
  | 'Windows 8.1 (Tecra A9)'
  | 'Android / Termux (Mobicel P12)'
  | 'Web / Cross-Platform';

export interface ProjectMilestone {
  id: string;
  title: string;
  targetDate: string;
  completed: boolean;
}

export interface SoftwareProject {
  id: string;
  name: string;
  status: ProjectStatus;
  platform: ProjectPlatform;
  mode: WorkingMode;
  localPath: string;
  backupPath: string;
  summary: string;
  documentation: string;
  updatedAt: string;
  deadline?: string;
  progress?: number;
  milestones?: ProjectMilestone[];
}

export const SKILL_CATEGORIES = [
  'Cyber Defence & Security',
  'Windows & Hardware',
  'Termux & Android',
  'Networking',
  'Web & Automation',
] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export type SkillStage = 'Learning' | 'Practicing' | 'Dependable';

export interface TechnicalSkill {
  id: string;
  name: string;
  category: SkillCategory;
  stage: SkillStage;
  lastPracticed: string;
  notes: string;
}

export type NoteTopic =
  | 'Project Note'
  | 'Termux & Shizuku'
  | 'PowerShell & PC'
  | 'Operations';

export interface LocalNote {
  id: string;
  title: string;
  topic: NoteTopic;
  mode: WorkingMode;
  body: string;
  pinned: boolean;
  updatedAt: string;
}

export type EvidenceSourceType =
  | 'Public Social Post'
  | 'CCTV Export'
  | 'Messaging Forward'
  | 'Web Page'
  | 'Other';

export type EvidenceStatus = 'Draft' | 'Hashed' | 'Submitted';

export interface EvidenceRecord {
  id: string;
  caseRef: string;
  sourceUrl: string;
  sourceType: EvidenceSourceType;
  sha256: string;
  fileName: string;
  frameTimestamp: string;
  recordedAt: string;
  notes: string;
  status: EvidenceStatus;
}
