# Task Activity History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a per-task activity log recording all field changes, creations, and deletions, exposed via a new `GET /tasks/:id/history` endpoint.

**Architecture (vertical slices):** Three independent end-to-end slices, each touching type → store → route → test. Slice 1 is the tracer bullet that wires the full pipeline with creation events. Slice 2 adds update diffing. Slice 3 adds deletion tracking and housekeeping. A separate `Map<string, ActivityEntry[]>` in `src/store.ts` stores the log alongside the existing `tasks` Map.

**Tech Stack:** Node 20, TypeScript 5 strict, Express 4, Vitest, Supertest, uuid v4 (already installed)

## Global Constraints

- No new npm/pnpm dependencies — use only what is already in `package.json`
- No real database — in-memory store only (`src/store.ts`)
- Existing API response shapes must not change (additive only)
- All IDs use `uuidv4()` from the `uuid` package
- Errors: `res.status(N).json({ error: "..." })` — never throw from routes
- `store.reset()` must clear histories alongside tasks
- Tests: import `store` from `../src/store`, call `store.reset()` in `beforeEach()`, use Vitest (not Jest), use Supertest against `createApp()` — never spin up a real server

---

### Slice 1 (Tracer Bullet): Creation Events — Full Pipeline

**What this proves:** `GET /tasks/:id/history` returns a real response end-to-end.  
**Deliverable:** After `POST /tasks`, `GET /tasks/:id/history` returns `{ taskId, history: [{ action: "created", ... }], count: 1 }`.

**Files:**

- Modify: `src/types/task.ts` — append `ActivityEntry` interface
- Modify: `src/store.ts` — add `histories` Map, `appendHistory`, update `create()`, add `getHistory()`
- Modify: `src/routes/tasks.ts` — add `GET /:id/history` handler
- Modify: `tests/tasks.test.ts` — add 2 tests (created event + 404 for unknown)

**Produces for Slices 2 & 3:** `ActivityEntry` type · `appendHistory(taskId, entry)` · `store.getHistory(id)`

- [ ] **Step 1: Write two failing tests — append to `tests/tasks.test.ts`**

```typescript
// ── task history ─────────────────────────────────────────────────────────────
describe("GET /tasks/:id/history", () => {
  it("returns 404 for a task id that has never existed", async () => {
    const res = await request(app).get("/tasks/nonexistent-id/history");
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/task not found/i);
  });

  it("returns a created event after POST /tasks", async () => {
    const { body: created } = await request(app)
      .post("/tasks")
      .send({ title: "History task" });

    const res = await request(app).get(`/tasks/${created.id}/history`);
    expect(res.status).toBe(200);
    expect(res.body.taskId).toBe(created.id);
    expect(res.body.count).toBe(1);
    expect(res.body.history[0].action).toBe("created");
    expect(res.body.history[0].id).toBeTruthy();
    expect(res.body.history[0].timestamp).toBeTruthy();
    expect(res.body.history[0].changes).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run `pnpm test`** — Expected: 2 new FAIL (route not registered yet)

- [ ] **Step 3: Append `ActivityEntry` to `src/types/task.ts`**

```typescript
export interface ActivityEntry {
  id: string; // uuid v4
  action: "created" | "updated" | "deleted";
  timestamp: string; // ISO-8601
  changes?: Array<{ field: string; from: unknown; to: unknown }>; // "updated" only
}
```

- [ ] **Step 4: Update import in `src/store.ts`**

```typescript
import {
  Task,
  CreateTaskBody,
  UpdateTaskBody,
  ActivityEntry,
} from "./types/task";
```

- [ ] **Step 5: Add `histories` Map and `appendHistory` helper in `src/store.ts`** — after `const tasks: Map<string, Task> = new Map();`

```typescript
const histories: Map<string, ActivityEntry[]> = new Map();

function appendHistory(taskId: string, entry: ActivityEntry): void {
  const existing = histories.get(taskId) ?? [];
  histories.set(taskId, [...existing, entry]);
}
```

- [ ] **Step 6: Update `create()` in `src/store.ts` to append a "created" entry**

```typescript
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
    appendHistory(task.id, { id: uuidv4(), action: "created", timestamp: now });
    return task;
  },
```

- [ ] **Step 7: Add `getHistory()` to the `store` object in `src/store.ts`** — after the `delete` method, before `reset`

```typescript
  getHistory(id: string): ActivityEntry[] | undefined {
    return histories.get(id);
  },
```

- [ ] **Step 8: Add `GET /:id/history` handler to `src/routes/tasks.ts`** — insert before `export { router as taskRouter };`

```typescript
// GET /tasks/:id/history — activity log (persists after task deletion)
router.get("/:id/history", (req: Request, res: Response) => {
  const history = store.getHistory(req.params.id);
  if (history === undefined) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json({ taskId: req.params.id, history, count: history.length });
});
```

> `/:id/history` (2 path segments) does not conflict with `/:id` (1 segment). Registration order relative to `/:id` does not matter.

- [ ] **Step 9: Run `pnpm test`** — Expected: all tests pass including the 2 new history tests

- [ ] **Step 10: Run `pnpm lint`** — Expected: no errors

- [ ] **Step 11: Commit**

```bash
git add src/types/task.ts src/store.ts src/routes/tasks.ts tests/tasks.test.ts
git commit -m "feat: tracer bullet — GET /tasks/:id/history with creation events"
```

---

### Slice 2: Update Tracking

**What this adds:** Every `PATCH` appends an `"updated"` entry listing only fields that actually changed, with `from`/`to` values.  
**Deliverable:** After `PATCH /tasks/:id`, `GET /tasks/:id/history` returns a second entry with `action: "updated"` and a `changes` array.

**Files:**

- Modify: `src/store.ts` — update `update()` to diff fields
- Modify: `tests/tasks.test.ts` — add 2 tests (changed fields recorded, unchanged fields omitted)

- [ ] **Step 1: Write two failing tests — add inside the existing `describe("GET /tasks/:id/history")` block in `tests/tasks.test.ts`**

```typescript
it("records only the changed fields on PATCH", async () => {
  const { body: created } = await request(app)
    .post("/tasks")
    .send({ title: "Update test", priority: "low" });

  await request(app)
    .patch(`/tasks/${created.id}`)
    .send({ status: "in-progress" });

  const res = await request(app).get(`/tasks/${created.id}/history`);
  expect(res.body.count).toBe(2);
  const updateEntry = res.body.history[1];
  expect(updateEntry.action).toBe("updated");
  expect(updateEntry.changes).toHaveLength(1);
  expect(updateEntry.changes[0].field).toBe("status");
  expect(updateEntry.changes[0].from).toBe("todo");
  expect(updateEntry.changes[0].to).toBe("in-progress");
});

it("does not record unchanged fields in changes", async () => {
  const { body: created } = await request(app)
    .post("/tasks")
    .send({ title: "No change test", priority: "high" });

  await request(app).patch(`/tasks/${created.id}`).send({ priority: "high" });

  const res = await request(app).get(`/tasks/${created.id}/history`);
  expect(res.body.history[1].changes).toHaveLength(0);
});
```

- [ ] **Step 2: Run `pnpm test`** — Expected: 2 new FAIL (history only has 1 entry — `update()` not yet tracked)

- [ ] **Step 3: Replace `update()` in `src/store.ts`**

```typescript
  update(id: string, patch: UpdateTaskBody): Task | undefined {
    const existing = tasks.get(id);
    if (!existing) return undefined;

    const changes: NonNullable<ActivityEntry["changes"]> = [];
    for (const field of Object.keys(patch) as (keyof UpdateTaskBody)[]) {
      const from = existing[field as keyof Task];
      const to = patch[field];
      if (JSON.stringify(from) !== JSON.stringify(to)) {
        changes.push({ field, from, to });
      }
    }

    const updated: Task = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    tasks.set(id, updated);
    appendHistory(id, { id: uuidv4(), action: "updated", timestamp: updated.updatedAt, changes });
    return updated;
  },
```

- [ ] **Step 4: Run `pnpm test`** — Expected: all tests pass

- [ ] **Step 5: Run `pnpm lint`** — Expected: no errors

- [ ] **Step 6: Commit**

```bash
git add src/store.ts tests/tasks.test.ts
git commit -m "feat: record field-level changes on task update"
```

---

### Slice 3: Deletion Tracking + Housekeeping

**What this adds:** `DELETE` appends a `"deleted"` entry and keeps history alive after removal. `reset()` clears histories. Seeded tasks get an initial "created" entry.  
**Deliverable:** After `DELETE /tasks/:id`, `GET /tasks/:id/history` still returns `200` with a `"deleted"` event.

**Files:**

- Modify: `src/store.ts` — update `delete()`, `reset()`, `seed()`
- Modify: `tests/tasks.test.ts` — add 1 test (history accessible + shows deleted event after DELETE)

- [ ] **Step 1: Write one failing test — add inside the existing `describe("GET /tasks/:id/history")` block**

```typescript
it("returns history with a deleted event after DELETE /tasks/:id", async () => {
  const { body: created } = await request(app)
    .post("/tasks")
    .send({ title: "Delete history test" });

  await request(app).delete(`/tasks/${created.id}`);

  const res = await request(app).get(`/tasks/${created.id}/history`);
  expect(res.status).toBe(200);
  expect(res.body.count).toBe(2);
  expect(res.body.history[1].action).toBe("deleted");
  expect(res.body.history[1].changes).toBeUndefined();
});
```

- [ ] **Step 2: Run `pnpm test`** — Expected: 1 new FAIL (after DELETE, `GET /tasks/:id/history` returns 404 because history is wiped with the task)

- [ ] **Step 3: Replace `delete()` in `src/store.ts`**

```typescript
  delete(id: string): boolean {
    if (!tasks.has(id)) return false;
    appendHistory(id, { id: uuidv4(), action: "deleted", timestamp: new Date().toISOString() });
    tasks.delete(id);
    return true;
  },
```

- [ ] **Step 4: Replace `reset()` in `src/store.ts`**

```typescript
  reset(): void {
    tasks.clear();
    histories.clear();
    seed();
  },
```

- [ ] **Step 5: Update `seed()` forEach in `src/store.ts` so seeded tasks have history**

```typescript
seedData.forEach((t) => {
  tasks.set(t.id, t);
  appendHistory(t.id, {
    id: uuidv4(),
    action: "created",
    timestamp: t.createdAt,
  });
});
```

- [ ] **Step 6: Run `pnpm test`** — Expected: all tests pass

- [ ] **Step 7: Run `pnpm lint`** — Expected: no errors

- [ ] **Step 8: Commit**

```bash
git add src/store.ts tests/tasks.test.ts
git commit -m "feat: track deletion events and persist history after task removal"
```
