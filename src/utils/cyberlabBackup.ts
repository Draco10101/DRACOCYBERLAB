import type {
  CyberLabBackupPayload,
  LabModule,
  LabProject,
  LabTask,
  ModuleDifficulty,
  ModuleStatus,
  MovementMode,
  MovementReading,
  ProjectStatus,
  ScopeLedgerEntry,
  ScopeLedgerStatus,
  SessionLogEntry,
  TaskPriority,
  TaskStatus,
} from '../types/cyberlab';

const PROJECT_STATUSES: readonly ProjectStatus[] = ['Planning', 'Active', 'Paused', 'Done'];
const MODULE_DIFFICULTIES: readonly ModuleDifficulty[] = ['Beginner', 'Intermediate', 'Advanced'];
const MODULE_STATUSES: readonly ModuleStatus[] = ['Not Started', 'In Progress', 'Complete'];
const TASK_STATUSES: readonly TaskStatus[] = ['To Do', 'In Progress', 'Done'];
const TASK_PRIORITIES: readonly TaskPriority[] = ['Low', 'Medium', 'High'];
const MOVEMENT_MODES: readonly MovementMode[] = ['1D', '2D', '3D'];
const SCOPE_STATUSES: readonly ScopeLedgerStatus[] = ['blocked', 'planned', 'approved', 'done'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isString(v: unknown): v is string {
  return typeof v === 'string';
}

export function buildBackupPayload(input: {
  projects: LabProject[];
  modules: LabModule[];
  tasks: LabTask[];
  sessionLogs: SessionLogEntry[];
  movementReadings?: MovementReading[];
  scopeLedger?: ScopeLedgerEntry[];
}): CyberLabBackupPayload {
  return {
    app: 'DRACO10101 Cyber Lab Dashboard',
    version: 1,
    exportedAt: new Date().toISOString(),
    projects: input.projects,
    modules: input.modules,
    tasks: input.tasks,
    sessionLogs: input.sessionLogs,
    movementReadings: input.movementReadings ?? [],
    scopeLedger: input.scopeLedger ?? [],
  };
}

export function downloadJsonBackup(payload: CyberLabBackupPayload): void {
  const datePart = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `draco10101-cyber-lab-backup-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type ParseBackupResult =
  | {
      ok: true;
      data: {
        projects?: LabProject[];
        modules: LabModule[];
        tasks: LabTask[];
        sessionLogs: SessionLogEntry[];
        movementReadings?: MovementReading[];
        scopeLedger?: ScopeLedgerEntry[];
      };
    }
  | { ok: false; error: string };

export function parseAndValidateBackupJson(rawText: string): ParseBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON file. Could not parse file contents.',
    };
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      error: 'Invalid backup format. Expected a JSON object at the root.',
    };
  }

  if (!Array.isArray(parsed.modules)) {
    return {
      ok: false,
      error: 'Invalid backup format: missing "modules" array.',
    };
  }
  if (!Array.isArray(parsed.tasks)) {
    return {
      ok: false,
      error: 'Invalid backup format: missing "tasks" array.',
    };
  }
  if (!Array.isArray(parsed.sessionLogs)) {
    return {
      ok: false,
      error: 'Invalid backup format: missing "sessionLogs" array.',
    };
  }

  const modules: LabModule[] = [];
  for (let i = 0; i < parsed.modules.length; i++) {
    const m = parsed.modules[i];
    if (!isRecord(m)) {
      return { ok: false, error: `Invalid module at index ${i}.` };
    }
    if (!isNonEmptyString(m.id) || !isNonEmptyString(m.title) || !isNonEmptyString(m.category)) {
      return { ok: false, error: `Module #${i + 1} is missing id, title, or category.` };
    }
    if (!MODULE_DIFFICULTIES.includes(m.difficulty as ModuleDifficulty)) {
      return { ok: false, error: `Module #${i + 1} has an invalid difficulty value.` };
    }
    if (!MODULE_STATUSES.includes(m.status as ModuleStatus)) {
      return { ok: false, error: `Module #${i + 1} has an invalid status value.` };
    }
    if (m.notes !== undefined && !isString(m.notes)) {
      return { ok: false, error: `Module #${i + 1} notes must be text.` };
    }
    modules.push({
      id: m.id.trim(),
      title: m.title.trim(),
      category: m.category.trim(),
      difficulty: m.difficulty as ModuleDifficulty,
      status: m.status as ModuleStatus,
      notes: (m.notes as string | undefined) ?? '',
    });
  }

  const tasks: LabTask[] = [];
  for (let i = 0; i < parsed.tasks.length; i++) {
    const t = parsed.tasks[i];
    if (!isRecord(t)) {
      return { ok: false, error: `Invalid task at index ${i}.` };
    }
    if (!isNonEmptyString(t.id) || !isNonEmptyString(t.title) || !isNonEmptyString(t.project)) {
      return { ok: false, error: `Task #${i + 1} is missing id, title, or project.` };
    }
    if (!TASK_PRIORITIES.includes(t.priority as TaskPriority)) {
      return { ok: false, error: `Task #${i + 1} has an invalid priority value.` };
    }
    if (!TASK_STATUSES.includes(t.status as TaskStatus)) {
      return { ok: false, error: `Task #${i + 1} has an invalid status value.` };
    }
    if (t.dueDate !== undefined && !isString(t.dueDate)) {
      return { ok: false, error: `Task #${i + 1} dueDate must be text.` };
    }
    tasks.push({
      id: t.id.trim(),
      title: t.title.trim(),
      project: t.project.trim(),
      priority: t.priority as TaskPriority,
      status: t.status as TaskStatus,
      dueDate: (t.dueDate as string | undefined) ?? '',
    });
  }

  const sessionLogs: SessionLogEntry[] = [];
  for (let i = 0; i < parsed.sessionLogs.length; i++) {
    const s = parsed.sessionLogs[i];
    if (!isRecord(s)) {
      return { ok: false, error: `Invalid session log at index ${i}.` };
    }
    if (
      !isNonEmptyString(s.id) ||
      !isNonEmptyString(s.date) ||
      !isNonEmptyString(s.duration) ||
      !isNonEmptyString(s.module) ||
      !isNonEmptyString(s.learned)
    ) {
      return {
        ok: false,
        error: `Session log #${i + 1} is missing required fields (id, date, duration, module, or learned).`,
      };
    }
    if (s.blockers !== undefined && !isString(s.blockers)) {
      return { ok: false, error: `Session log #${i + 1} blockers must be text.` };
    }
    sessionLogs.push({
      id: s.id.trim(),
      date: s.date.trim(),
      duration: s.duration.trim(),
      module: s.module.trim(),
      learned: s.learned.trim(),
      blockers: (s.blockers as string | undefined) ?? '',
    });
  }

  let projects: LabProject[] | undefined;
  if (parsed.projects !== undefined) {
    if (!Array.isArray(parsed.projects)) {
      return { ok: false, error: 'Invalid backup format: "projects" must be an array.' };
    }
    projects = [];
    for (let i = 0; i < parsed.projects.length; i++) {
      const p = parsed.projects[i];
      if (
        !isRecord(p) ||
        !isNonEmptyString(p.id) ||
        !isNonEmptyString(p.name) ||
        !PROJECT_STATUSES.includes(p.status as ProjectStatus)
      ) {
        return { ok: false, error: `Project #${i + 1} is invalid.` };
      }
      projects.push({
        id: p.id.trim(),
        name: p.name.trim(),
        description: isString(p.description) ? p.description : '',
        status: p.status as ProjectStatus,
      });
    }
  }

  let movementReadings: MovementReading[] | undefined;
  if (parsed.movementReadings !== undefined) {
    if (!Array.isArray(parsed.movementReadings)) {
      return {
        ok: false,
        error: 'Invalid backup format: "movementReadings" must be an array.',
      };
    }
    movementReadings = [];
    for (let i = 0; i < parsed.movementReadings.length; i++) {
      const r = parsed.movementReadings[i];
      if (
        !isRecord(r) ||
        !isNonEmptyString(r.id) ||
        !isNonEmptyString(r.objectLabel) ||
        !MOVEMENT_MODES.includes(r.mode as MovementMode) ||
        typeof r.elapsedMs !== 'number' ||
        !Number.isFinite(r.elapsedMs) ||
        r.elapsedMs < 0 ||
        typeof r.x !== 'number' ||
        !Number.isFinite(r.x) ||
        typeof r.y !== 'number' ||
        !Number.isFinite(r.y) ||
        typeof r.z !== 'number' ||
        !Number.isFinite(r.z)
      ) {
        return {
          ok: false,
          error: `Movement reading #${i + 1} is invalid.`,
        };
      }
      movementReadings.push({
        id: r.id.trim(),
        objectLabel: r.objectLabel.trim(),
        mode: r.mode as MovementMode,
        elapsedMs: r.elapsedMs,
        x: r.x,
        y: r.y,
        z: r.z,
        unit: isString(r.unit) && r.unit.trim() ? r.unit.trim() : 'units',
        note: isString(r.note) ? r.note.trim() : '',
        recordedAt: isString(r.recordedAt) ? r.recordedAt : '',
      });
    }
  }

  let scopeLedger: ScopeLedgerEntry[] | undefined;
  if (parsed.scopeLedger !== undefined) {
    if (!Array.isArray(parsed.scopeLedger)) {
      return {
        ok: false,
        error: 'Invalid backup format: "scopeLedger" must be an array.',
      };
    }
    scopeLedger = [];
    for (let i = 0; i < parsed.scopeLedger.length; i++) {
      const s = parsed.scopeLedger[i];
      if (
        !isRecord(s) ||
        !isNonEmptyString(s.id) ||
        !isNonEmptyString(s.date) ||
        !isNonEmptyString(s.project) ||
        !isNonEmptyString(s.category) ||
        !isNonEmptyString(s.target) ||
        !SCOPE_STATUSES.includes(s.status as ScopeLedgerStatus)
      ) {
        return {
          ok: false,
          error: `Scope ledger entry #${i + 1} is invalid.`,
        };
      }
      scopeLedger.push({
        id: s.id.trim(),
        date: s.date.trim(),
        project: s.project.trim(),
        category: s.category.trim(),
        target: s.target.trim(),
        steps: isString(s.steps) ? s.steps.trim() : '',
        result: isString(s.result) ? s.result.trim() : '',
        status: s.status as ScopeLedgerStatus,
      });
    }
  }

  return {
    ok: true,
    data: { projects, modules, tasks, sessionLogs, movementReadings, scopeLedger },
  };
}
