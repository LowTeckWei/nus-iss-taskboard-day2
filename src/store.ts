import { v4 as uuidv4 } from "uuid";
import { Task, CreateTaskBody, UpdateTaskBody } from "./types/task";
import { ActivityRecord, ActivityChange, ActivityField, ActivityAction } from "./types/activity";

// Simple in-memory store — no database needed for labs.
// State lives here; tests import `store` directly to reset between runs.

const tasks: Map<string, Task> = new Map();
const activities: ActivityRecord[] = [];

const TRACKED_FIELDS: ActivityField[] = ["title", "description", "status", "priority", "tags"];

function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((value, index) => value === b[index]);
  }
  return a === b;
}

function buildSummary(action: ActivityAction, changes: ActivityChange[]): string {
  if (action === "created") return "Task created";
  if (action === "deleted") return "Task deleted";
  return `Task updated: ${changes.map((c) => c.field).join(", ")}`;
}

function recordActivity(taskId: string, action: ActivityAction, changes: ActivityChange[]): void {
  activities.push({
    id: uuidv4(),
    taskId,
    action,
    timestamp: new Date().toISOString(),
    summary: buildSummary(action, changes),
    changes,
  });
}

// Seed a couple of tasks so the API returns something on first run.
function seed(): void {
  const now = new Date().toISOString();
  const seedData: Task[] = [
    {
      id: uuidv4(),
      title: "Set up CI pipeline",
      description: "Add GitHub Actions workflow to run tests on every PR.",
      status: "todo",
      priority: "high",
      tags: ["devops", "ci"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: uuidv4(),
      title: "Write API docs",
      description: "Document all endpoints in docs/API.md.",
      status: "in-progress",
      priority: "medium",
      tags: ["docs"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: uuidv4(),
      title: "Fix login redirect bug",
      status: "done",
      priority: "high",
      tags: ["bug", "auth"],
      createdAt: now,
      updatedAt: now,
    },
  ];
  seedData.forEach((t) => tasks.set(t.id, t));
}

seed();

export const store = {
  // ── read ────────────────────────────────────────────────────────────────
  getAll(): Task[] {
    return [...tasks.values()];
  },

  getById(id: string): Task | undefined {
    return tasks.get(id);
  },

  getHistory(): ActivityRecord[] {
    return [...activities].reverse();
  },

  // ── write ───────────────────────────────────────────────────────────────
  create(body: CreateTaskBody): Task {
    const now = new Date().toISOString();
    const task: Task = {
      id: uuidv4(),
      title: body.title,
      description: body.description,
      status: "todo",
      priority: body.priority ?? "medium",
      tags: body.tags ?? [],
      createdAt: now,
      updatedAt: now,
    };
    tasks.set(task.id, task);

    const changes: ActivityChange[] = TRACKED_FIELDS.filter((field) => task[field] !== undefined).map((field) => ({
      field,
      before: undefined,
      after: task[field],
    }));
    recordActivity(task.id, "created", changes);

    return task;
  },

  update(id: string, patch: UpdateTaskBody): Task | undefined {
    const existing = tasks.get(id);
    if (!existing) return undefined;

    const changes: ActivityChange[] = TRACKED_FIELDS.filter((field) => Object.prototype.hasOwnProperty.call(patch, field))
      .filter((field) => !sameValue(existing[field], patch[field]))
      .map((field) => ({
        field,
        before: existing[field],
        after: patch[field],
      }));

    const updated: Task = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    tasks.set(id, updated);

    if (changes.length > 0) {
      recordActivity(id, "updated", changes);
    }

    return updated;
  },

  delete(id: string): boolean {
    const existing = tasks.get(id);
    if (!existing) return false;

    const deleted = tasks.delete(id);
    if (deleted) {
      const changes: ActivityChange[] = TRACKED_FIELDS.filter((field) => existing[field] !== undefined).map((field) => ({
        field,
        before: existing[field],
        after: undefined,
      }));
      recordActivity(id, "deleted", changes);
    }
    return deleted;
  },

  // ── test helper ─────────────────────────────────────────────────────────
  /** Clear all tasks and re-seed. Call in beforeEach() in tests. */
  reset(): void {
    tasks.clear();
    activities.length = 0;
    seed();
  },
};
