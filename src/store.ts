import { v4 as uuidv4 } from "uuid";
import { Task, CreateTaskBody, UpdateTaskBody } from "./types/task";
import { TaskActivity, ActivityType } from "./types/activity";

// Simple in-memory store — no database needed for labs.
// State lives here; tests import `store` directly to reset between runs.

const tasks: Map<string, Task> = new Map();
const taskActivity: Map<string, TaskActivity[]> = new Map();

function buildActivityMessage(type: ActivityType): string {
  if (type === "created") {
    return "Task created";
  }
  if (type === "deleted") {
    return "Task deleted";
  }
  return "Task updated";
}

function appendActivity(
  taskId: string,
  entry: Omit<TaskActivity, "id" | "taskId" | "timestamp" | "message"> & {
    message?: string;
  }
): void {
  const existing = taskActivity.get(taskId) ?? [];
  taskActivity.set(taskId, [
    ...existing,
    {
      id: uuidv4(),
      taskId,
      timestamp: new Date().toISOString(),
      message: entry.message ?? buildActivityMessage(entry.type),
      ...entry,
    },
  ]);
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

  getActivityByTaskId(id: string): TaskActivity[] {
    return taskActivity.get(id) ?? [];
  },

  hasTaskOrActivity(id: string): boolean {
    return tasks.has(id) || taskActivity.has(id);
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
    appendActivity(task.id, { type: "created" });
    return task;
  },

  update(id: string, patch: UpdateTaskBody): Task | undefined {
    const existing = tasks.get(id);
    if (!existing) return undefined;
    const updated: Task = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    tasks.set(id, updated);
    return updated;
  },

  delete(id: string): boolean {
    const existing = tasks.get(id);
    if (!existing) return false;

    appendActivity(id, { type: "deleted" });
    tasks.delete(id);
    return true;
  },

  // ── test helper ─────────────────────────────────────────────────────────
  /** Clear all tasks and re-seed. Call in beforeEach() in tests. */
  reset(): void {
    tasks.clear();
    taskActivity.clear();
    seed();
  },
};
