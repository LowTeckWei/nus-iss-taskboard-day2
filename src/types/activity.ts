export type ActivityType = "created" | "updated" | "deleted";

export interface TaskActivity {
  id: string;
  taskId: string;
  type: ActivityType;
  message: string;
  timestamp: string;
  changes?: Record<string, { from?: string | string[]; to?: string | string[] }>;
}
