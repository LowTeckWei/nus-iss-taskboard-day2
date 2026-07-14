import { Router, Request, Response } from "express";
import { store } from "../store";

const router = Router();

router.get("/", (req: Request, res: Response) => {
  const taskId = typeof req.query.taskId === "string" ? req.query.taskId : undefined;
  const activity = store.getActivity(taskId);
  res.json({ activity, count: activity.length });
});

export { router as activityRouter };