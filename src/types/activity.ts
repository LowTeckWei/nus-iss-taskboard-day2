export type ActivityAction = "created" | "updated" | "deleted";

export type ActivityField =
  | "title"
  | "description"
  | "status"
  | "priority"
  | "tags";

export interface ActivityChange {
  field: ActivityField;
  before: unknown;
  after: unknown;
}

export interface ActivityRecord {
  id: string;
  taskId: string;
  action: ActivityAction;
  timestamp: string;
  summary: string;
  changes: ActivityChange[];
}