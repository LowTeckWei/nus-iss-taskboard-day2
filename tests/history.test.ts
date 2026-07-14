import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { store } from "../src/store";

const app = createApp();

beforeEach(() => {
  store.reset();
});

describe("GET /history", () => {
  it("returns 200 with an empty activity list after reset", async () => {
    const res = await request(app).get("/history");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ activities: [], count: 0 });
  });

  it("returns created activity after creating a task", async () => {
    const created = await request(app)
      .post("/tasks")
      .send({ title: "Track me", priority: "high", tags: ["ops"] });

    const res = await request(app).get("/history");

    expect(created.status).toBe(201);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
    expect(res.body.activities[0].action).toBe("created");
    expect(res.body.activities[0].taskId).toBe(created.body.id);
    expect(Array.isArray(res.body.activities[0].changes)).toBe(true);
  });

  it("returns updated activity after patching a task", async () => {
    const created = await request(app).post("/tasks").send({ title: "Update me" });

    const updated = await request(app)
      .patch(`/tasks/${created.body.id}`)
      .send({ status: "done" });

    const res = await request(app).get("/history");

    expect(updated.status).toBe(200);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(res.body.activities[0].action).toBe("updated");
    expect(res.body.activities[0].taskId).toBe(created.body.id);
    expect(res.body.activities[0].changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "status", before: "todo", after: "done" }),
      ])
    );
  });

  it("returns deleted activity after deleting a task", async () => {
    const created = await request(app).post("/tasks").send({ title: "Delete me" });

    const deleted = await request(app).delete(`/tasks/${created.body.id}`);
    const res = await request(app).get("/history");

    expect(deleted.status).toBe(204);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(res.body.activities[0].action).toBe("deleted");
    expect(res.body.activities[0].taskId).toBe(created.body.id);
  });

  it("does not add updated activity when patch has no actual field change", async () => {
    const created = await request(app).post("/tasks").send({ title: "No-op update" });

    const patched = await request(app)
      .patch(`/tasks/${created.body.id}`)
      .send({ status: "todo" });

    const res = await request(app).get("/history");

    expect(patched.status).toBe(200);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
    expect(res.body.activities[0].action).toBe("created");
  });

  it("filters history by single taskId", async () => {
    const taskA = await request(app).post("/tasks").send({ title: "Task A" });
    const taskB = await request(app).post("/tasks").send({ title: "Task B" });

    await request(app).patch(`/tasks/${taskA.body.id}`).send({ status: "done" });

    const res = await request(app).get(`/history?taskId=${taskA.body.id}`);

    expect(taskB.status).toBe(201);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    res.body.activities.forEach((activity: { taskId: string }) => {
      expect(activity.taskId).toBe(taskA.body.id);
    });
  });

  it("filters history by repeated taskId query params", async () => {
    const taskA = await request(app).post("/tasks").send({ title: "Task A" });
    const taskB = await request(app).post("/tasks").send({ title: "Task B" });
    const taskC = await request(app).post("/tasks").send({ title: "Task C" });

    await request(app).patch(`/tasks/${taskA.body.id}`).send({ status: "done" });
    await request(app).patch(`/tasks/${taskB.body.id}`).send({ status: "done" });

    const res = await request(app).get(
      `/history?taskId=${taskA.body.id}&taskId=${taskB.body.id}`
    );

    expect(taskC.status).toBe(201);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(4);
    res.body.activities.forEach((activity: { taskId: string }) => {
      expect([taskA.body.id, taskB.body.id]).toContain(activity.taskId);
    });
  });

  it("applies limit query to history results", async () => {
    const created = await request(app).post("/tasks").send({ title: "Limit me" });

    await request(app).patch(`/tasks/${created.body.id}`).send({ status: "in-progress" });
    await request(app).patch(`/tasks/${created.body.id}`).send({ status: "done" });

    const res = await request(app).get("/history?limit=2");

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(res.body.activities).toHaveLength(2);
  });

  it("returns 400 for invalid limit query", async () => {
    const res = await request(app).get("/history?limit=bad");

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/limit/i);
  });
});
