# TaskBoard API Reference

Base URL: `http://localhost:3000`

## Health

| Method | Path      | Description                           |
| ------ | --------- | ------------------------------------- |
| GET    | `/health` | Returns `{ status: "ok", timestamp }` |

## Tasks

| Method | Path                 | Description                                                       |
| ------ | -------------------- | ----------------------------------------------------------------- |
| GET    | `/tasks`             | List all tasks. Accepts `?status=` and `?priority=` filters.      |
| GET    | `/tasks/:id`         | Get a single task by ID.                                          |
| POST   | `/tasks`             | Create a new task.                                                |
| PATCH  | `/tasks/:id`         | Partially update a task.                                          |
| DELETE | `/tasks/:id`         | Delete a task. Returns 204.                                       |
| GET    | `/tasks/:id/history` | Get the activity log for a task. History persists after deletion. |

### Task object

```json
{
  "id": "uuid",
  "title": "string",
  "description": "string (optional)",
  "status": "todo | in-progress | done",
  "priority": "low | medium | high",
  "tags": ["string"],
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

### POST /tasks body

```json
{
  "title": "required",
  "description": "optional",
  "priority": "optional",
  "tags": []
}
```

### PATCH /tasks/:id body

Any subset of: `title`, `description`, `status`, `priority`, `tags`.

### Error shape

```json
{ "error": "human-readable message" }
```

## Task History

### GET /tasks/:id/history

Returns the full activity log for a task. History is retained after the task is deleted — querying a deleted task's history still returns `200`.

Returns `404` only if the task ID has never existed.

**Response**

```json
{
  "taskId": "uuid",
  "count": 2,
  "history": [
    {
      "id": "uuid",
      "action": "created",
      "timestamp": "ISO-8601"
    },
    {
      "id": "uuid",
      "action": "updated",
      "timestamp": "ISO-8601",
      "changes": [{ "field": "status", "from": "todo", "to": "in-progress" }]
    }
  ]
}
```

**`action` values**

| Value       | Recorded when                                                               |
| ----------- | --------------------------------------------------------------------------- |
| `"created"` | `POST /tasks` succeeds                                                      |
| `"updated"` | `PATCH /tasks/:id` succeeds — only truly changed fields appear in `changes` |
| `"deleted"` | `DELETE /tasks/:id` succeeds — no `changes` field                           |

### HTTP status codes used

| Code | Meaning                        |
| ---- | ------------------------------ |
| 200  | OK                             |
| 201  | Created                        |
| 204  | Deleted (no body)              |
| 400  | Bad request (validation error) |
| 404  | Task not found                 |
