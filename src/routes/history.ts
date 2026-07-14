import { Router, Request, Response } from "express";
import { store } from "../store";

const router = Router();

function parseTaskIds(queryValue: unknown): string[] {
  if (typeof queryValue === "string") return [queryValue];
  if (Array.isArray(queryValue)) {
    return queryValue.filter((value): value is string => typeof value === "string");
  }
  return [];
}

function parseLimit(queryValue: unknown): number | undefined | null {
  if (queryValue === undefined) return undefined;
  if (typeof queryValue !== "string") return null;

  const parsed = Number(queryValue);
  if (!Number.isInteger(parsed) || parsed < 0) return null;
  return parsed;
}

// GET /history — return task activity history (newest first)
router.get("/", (req: Request, res: Response) => {
  const limit = parseLimit(req.query.limit);
  if (limit === null) {
    res.status(400).json({ error: "limit must be a non-negative integer" });
    return;
  }

  const taskIds = parseTaskIds(req.query.taskId);
  let activities = store.getHistory();

  if (taskIds.length > 0) {
    activities = activities.filter((activity) => taskIds.includes(activity.taskId));
  }

  if (limit !== undefined) {
    activities = activities.slice(0, limit);
  }

  res.json({ activities, count: activities.length });
});

export { router as historyRouter };