# Activity History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add additive activity history for task lifecycle events (create, update, overdue, delete) with global and task-scoped retrieval while preserving existing response shapes.

**Architecture:** Deliver in vertical slices. Each slice includes schema/store behavior, route integration, tests, docs, and verification before moving to the next slice. Activity data is append-only in-memory and ordered newest-first.

**Tech Stack:** Node 20, TypeScript 5, Express 4, Vitest, Supertest, uuid.

## Global Constraints

- Keep storage in-memory only in store logic.
- Do not break existing API response shapes; additive changes only.
- Keep route errors as `res.status(N).json({ error: "..." })`.
- Keep functional route handlers (no classes).
- Keep tests using Vitest + Supertest with `store.reset()` in `beforeEach()`.
- No new dependencies.

---

### Task 1: Vertical Slice 1 - Due Date + Created Activity + Global History Feed

**Files:**

- Create: `src/types/activity.ts`
- Modify: `src/types/task.ts`
- Modify: `src/middleware/validation.ts`
- Modify: `src/store.ts`
- Modify: `src/routes/tasks.ts` or add `src/routes/activity.ts` and register in `src/app.ts`
- Modify: `tests/tasks.test.ts`
- Create: `tests/activity.test.ts`
- Modify: `docs/API.md`

**Interfaces:**

- Consumes: existing task create and read flows.
- Produces:
  - optional `dueDate` in task create/update payloads (ISO-8601 string)
  - append-only activity event type model
  - `GET /activity` returning newest-first activity records

- [x] **Step 1: Write failing tests for dueDate acceptance/rejection and global activity feed visibility after task creation.**
- [x] **Step 2: Run targeted tests to confirm failures are for missing functionality.**
- [x] **Step 3: Implement minimal dueDate type and validation support (create + patch).**
- [x] **Step 4: Implement activity model and store logging for `task_created`.**
- [x] **Step 5: Implement `GET /activity` (newest-first order).**
- [x] **Step 6: Run targeted tests and make them pass.**
- [x] **Step 7: Update API docs with dueDate and global activity endpoint examples.**
- [x] **Step 8: Run full verification (`pnpm test`, `pnpm lint`).**
- [ ] **Step 9: Commit with message `feat: add due date and global activity feed foundation`.**

**Done-When (Slice 1):**

- New tasks with valid dueDate work.
- Invalid dueDate returns 400.
- Creating a task appends a visible `task_created` record in `GET /activity`.
- Existing task routes remain backward compatible.

---

### Task 2: Vertical Slice 2 - Task-Scoped History + PATCH Summary Events

**Files:**

- Modify: `src/store.ts`
- Modify: `src/routes/tasks.ts`
- Modify: `src/routes/activity.ts` (if created in Slice 1)
- Modify: `tests/activity.test.ts`
- Modify: `docs/API.md`

**Interfaces:**

- Consumes: Slice 1 activity store and global feed.
- Produces:
  - `GET /activity?taskId=<id>` filter behavior
  - `GET /tasks/:id/activity` scoped history
  - one `task_updated` summary event per PATCH request

- [x] **Step 1: Write failing tests for global filter, scoped endpoint, and PATCH summary event payload.**
- [x] **Step 2: Run targeted tests to confirm expected failures.**
- [x] **Step 3: Implement store query helpers for task filtering and scoped retrieval.**
- [x] **Step 4: Implement one-summary-per-PATCH activity generation with changed-field metadata.**
- [x] **Step 5: Implement/adjust routes for filter and scoped history behavior.**
- [x] **Step 6: Run targeted tests and make them pass.**
- [x] **Step 7: Update API docs with filter and scoped endpoint examples.**
- [x] **Step 8: Run full verification (`pnpm test`, `pnpm lint`).**
- [ ] **Step 9: Commit with message `feat: add scoped activity history and patch summary events`.**

**Done-When (Slice 2):**

- Global feed can be filtered by taskId.
- Task-scoped activity endpoint works for existing tasks.
- Each PATCH emits one summary activity record.
- Ordering remains newest-first and deterministic.

---

### Task 3: Vertical Slice 3 - Delete Retention + Overdue-on-Read Events

**Files:**

- Modify: `src/store.ts`
- Modify: `src/routes/tasks.ts`
- Modify: `tests/activity.test.ts`
- Modify: `docs/API.md`

**Interfaces:**

- Consumes: Slice 2 activity retrieval and summary events.
- Produces:
  - `task_deleted` retained in activity log after deletion
  - `task_overdue` generated on read/check (dueDate in past and status != done)
  - idempotent overdue emission (recorded once per task)

- [ ] **Step 1: Write failing tests for delete retention and overdue idempotency.**
- [ ] **Step 2: Run targeted tests to confirm failures.**
- [ ] **Step 3: Implement `task_deleted` emission before task removal and keep retained history in global feed.**
- [ ] **Step 4: Implement overdue detection in read paths with one-time emission guard.**
- [ ] **Step 5: Implement scoped endpoint behavior for deleted tasks (retain history with explicit metadata or defined error contract).**
- [ ] **Step 6: Run targeted tests and make them pass.**
- [ ] **Step 7: Update docs for delete and overdue event semantics.**
- [ ] **Step 8: Run full verification (`pnpm test`, `pnpm lint`).**
- [ ] **Step 9: Commit with message `feat: add retained delete history and overdue activity events`.**

**Done-When (Slice 3):**

- Delete events are retained and queryable in history.
- Overdue events are generated from reads and do not duplicate on repeated reads.
- Mixed timelines (create, update, overdue, delete) are correctly ordered and test-covered.

---

## Final Verification

- [ ] Run `pnpm test` and confirm all suites pass.
- [ ] Run `pnpm lint` and confirm no lint errors.
- [ ] Confirm existing response shapes are unchanged except additive dueDate and new activity endpoints.

## Out of Scope

- Pagination and cursoring for activity feed.
- Auth actor attribution on events.
- Persistent database storage.
- Realtime stream transport.
