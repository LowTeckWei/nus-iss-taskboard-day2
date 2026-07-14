export type ActivityEventType = "task_created" | "task_updated";

export interface ActivitySummary {
  changedFields: string[];
}

export interface ActivityEvent {
  id: string;
  taskId: string;
  eventType: ActivityEventType;
  timestamp: string;
  summary?: ActivitySummary;
}