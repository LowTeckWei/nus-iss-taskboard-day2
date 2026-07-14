import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { store } from "../src/store";

const app = createApp();

beforeEach(() => {
  store.reset();
});

describe("GET /activity", () => {
  it("returns created activity when a task is created", async () => {
    const createRes = await request(app)
      .post("/tasks")
      .send({ title: "Track me", dueDate: "2026-12-03T09:30:00.000Z" });

    expect(createRes.status).toBe(201);

    const activityRes = await request(app).get("/activity");

    expect(activityRes.status).toBe(200);
    expect(Array.isArray(activityRes.body.activity)).toBe(true);
    expect(activityRes.body.count).toBe(activityRes.body.activity.length);

    const createdEvent = activityRes.body.activity.find(
      (item: { eventType: string; taskId: string }) =>
        item.eventType === "task_created" && item.taskId === createRes.body.id
    );

    expect(createdEvent).toBeTruthy();
  });

  it("returns only matching records when taskId filter is provided", async () => {
    const first = await request(app).post("/tasks").send({ title: "Task one" });
    const second = await request(app).post("/tasks").send({ title: "Task two" });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const activityRes = await request(app).get(`/activity?taskId=${first.body.id}`);

    expect(activityRes.status).toBe(200);
    expect(activityRes.body.activity.every((item: { taskId: string }) => item.taskId === first.body.id)).toBe(true);
  });
});

describe("GET /tasks/:id/activity", () => {
  it("returns task activity when task exists", async () => {
    const createRes = await request(app).post("/tasks").send({ title: "Scoped history" });
    expect(createRes.status).toBe(201);

    const activityRes = await request(app).get(`/tasks/${createRes.body.id}/activity`);

    expect(activityRes.status).toBe(200);
    expect(activityRes.body.taskId).toBe(createRes.body.id);
    expect(Array.isArray(activityRes.body.activity)).toBe(true);
  });

  it("returns 404 when task does not exist", async () => {
    const activityRes = await request(app).get("/tasks/does-not-exist/activity");

    expect(activityRes.status).toBe(404);
    expect(activityRes.body.error).toMatch(/task not found/i);
  });
});

describe("PATCH /tasks/:id", () => {
  it("returns a summary activity record when task is updated", async () => {
    const createRes = await request(app)
      .post("/tasks")
      .send({ title: "Update source", priority: "low" });

    expect(createRes.status).toBe(201);

    const patchRes = await request(app)
      .patch(`/tasks/${createRes.body.id}`)
      .send({ title: "Update target", status: "in-progress" });

    expect(patchRes.status).toBe(200);

    const activityRes = await request(app).get(`/tasks/${createRes.body.id}/activity`);
    const updatedEvent = activityRes.body.activity.find(
      (item: { eventType: string }) => item.eventType === "task_updated"
    );

    expect(updatedEvent).toBeTruthy();
    expect(updatedEvent.summary.changedFields).toContain("title");
    expect(updatedEvent.summary.changedFields).toContain("status");
  });
});
