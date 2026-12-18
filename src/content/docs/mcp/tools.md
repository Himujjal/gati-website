---
title: "MCP tools"
description: "Reference for all 27 Gati MCP tools: purpose, required scope, parameters with bounds and defaults, and an example call for each."
section: "MCP"
order: 40
icon: "wrench"
updated: 2026-12-14
---

The server exposes 27 tools. This page documents each one: what it does, the scope it needs, every parameter with its type and bounds, and a worked call. The schemas here are transcribed from the server's input definitions, so a value that is out of bounds is rejected before the tool body runs.

Read [Scopes](/docs/mcp/scopes/) first if a tool you expect is missing — an unscoped tool is not registered at all, so it never appears in `tools/list`.

## Conventions

These rules apply to every tool.

- **Arguments are a JSON object.** Pass them as `params.arguments` in a `tools/call` request.
- **Results are JSON text.** The value lands in `result.content[0].text` as pretty-printed JSON. On failure the response has `isError: true` and the message as plain text in the same array.
- **`workspaceId` is accepted by every workspace-scoped tool.** It is a workspace ID or slug, 1–128 characters, and always optional. It is required in practice when the credential is not bound to a workspace and the user belongs to more than one; if it is omitted and the account has exactly one workspace, that one is used. A value that disagrees with a bound credential is rejected.
- **Opaque IDs are 1–128 character strings.** Do not construct them; read them from a list tool first.
- **Dates are `YYYY-MM-DD` strings.** The schema enforces that shape with a regular expression.
- **Lists are capped.** Every list tool takes a `limit` with a documented maximum, and returns at most that many items. There is no cursor; raise `limit` rather than paging.
- **Write tools are annotated.** Write tools carry `readOnlyHint: false` so clients can prompt before running them, and they are absent entirely when the workspace write policy is not `enabled`.
- **Areas here are a reading aid.** The server reports each tool's `group` as `Workspace`, `Search`, `Projects`, `Chat`, or `Files`. This page keeps those five and pulls the attachment and file transfer tools into a sixth heading, *Downloads and uploads*, because they are easier to understand together.

### Inline attachments

Three tools accept inline attachments (`tasks_create`, `tasks_update.addAttachments`, `messages_send`). The array holds at most 5 items, and each item has this shape:

| Name | Type | Required | Bounds | Meaning |
| --- | --- | --- | --- | --- |
| `name` | string | yes | 1–255 characters, no `/` or `\` | Filename with extension |
| `mimeType` | string enum | yes | `image/jpeg`, `image/png`, `image/webp`, `application/pdf`, `audio/mp4`, `audio/m4a`, `audio/x-m4a`, `audio/webm`, `audio/ogg`, `audio/mpeg`, `audio/wav` | Attachment MIME type |
| `contentBase64` | string | yes | 1–7,000,000 characters, decoding to 1 byte–5 MiB | Base64-encoded bytes |

Across one call the decoded attachments must total at most 8 MiB. Anything bigger is a drive upload, not an attachment — see [Uploads](#files_upload).

## Workspace

### `gati_whoami`

Returns the authenticated user, the credential kind, the granted scopes, the bound workspace, the effective write policy, and the workspaces this credential can reach. It is the smoke test for a new connection, and the only tool that needs no scope.

**Scopes:** none.

**Parameters:** none.

```json
{}
```

The response includes `user`, `authKind` (`oauth` or `api_key`), `clientName`, `scopes`, `boundWorkspaceId`, `writePolicy`, and `workspaces[]` with each workspace's `id`, `name`, `slug`, and `role`.

### `workspaces_list`

Lists the workspaces this credential can reach. If the credential is bound to one workspace, the list has exactly that one.

**Scopes:** `workspaces:read`.

**Parameters:** none.

```json
{}
```

### `members_list`

Lists active members of a workspace with their ID, name, email, and role. Use it to resolve the `assigneeId` that `tasks_create` and `tasks_update` expect.

**Scopes:** `members:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug; optional when the token is workspace-bound |
| `limit` | integer | no | Default 50; 1–100 | Maximum members to return |

```json
{
  "workspaceId": "product",
  "limit": 20
}
```

## Search

### `workspace_search`

Searches readable projects, tasks, milestones, drive files and docs, and chat channels and messages in one query. Results are grouped per domain.

**Scopes:** `search:read`. Each domain additionally needs its own read scope: `projects:read` for `projects`, `files:read` for `files`, `chat:read` for `chat`. A domain whose read scope is missing is skipped and returns an empty array rather than an error.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `query` | string | yes | 1–200 characters | Search terms |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |
| `domains` | array of enum | no | Any of `projects`, `files`, `chat`; defaults to all three | Domains to search |
| `limit` | integer | no | Default 10; 1–25 | Maximum hits per domain |

```json
{
  "query": "billing migration",
  "workspaceId": "product",
  "domains": ["projects", "files"],
  "limit": 5
}
```

## Projects and tasks

### `projects_list`

Lists readable projects with their workflow statuses, priorities, and project keys. Statuses and priorities come back with IDs, so this is the call that tells you what values `tasks_create` will accept for `status` and `priority`.

**Scopes:** `projects:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |
| `limit` | integer | no | Default 20; 1–50 | Maximum projects |

```json
{
  "workspaceId": "product",
  "limit": 10
}
```

Projects the user cannot read are skipped silently, so the list is shorter than the workspace's real project count.

### `tasks_list`

Lists tasks in one project, with optional filters for status, assignee, and completion state.

**Scopes:** `projects:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `projectId` | string | yes | 1–128 characters | Project ID from `projects_list` |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |
| `status` | string | no | 1–128 characters | Status ID or name |
| `assigneeId` | string | no | 1–128 characters | Filter by assignee user ID |
| `done` | boolean | no | — | Filter by completion state |
| `limit` | integer | no | Default 25; 1–50 | Maximum tasks |

```json
{
  "projectId": "8f14e45f-ceea-467f-a1d0-1b6c0f0f9a11",
  "status": "Ongoing",
  "limit": 10
}
```

Status matching is forgiving: an exact ID wins; otherwise the name is compared case-insensitively, then the status seed key, then the segment after the last `:` in the ID. `completed` and `done` map to the project's completed status, `in_progress`, `in progress`, and `ongoing` to its started status, and `todo`, `to do`, and `unstarted` to its unstarted status.

Each returned task carries `id`, `key`, `projectId`, `title`, `done`, `statusId`, `statusName`, `priorityId`, `priorityName`, `dueDate`, `assignees`, `attachments`, and `archivedAt`.

### `tasks_get`

Fetches one task in full: description, comments, parent and blocked-by links, attachments, and metadata, plus the resolved `statusName` and `priorityName`.

**Scopes:** `projects:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `taskId` | string | yes | 1–128 characters | Task ID |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "taskId": "3b241101-e2bb-4255-8caf-4136c566a962"
}
```

### `projects_create`

Creates a team project with the workspace's default statuses and priorities.

**Scopes:** `projects:write`. Also requires the write policy to be `enabled`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `name` | string | yes | 1–200 characters | Project name |
| `key` | string | no | 1–12 characters | Project key, conventionally uppercase |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "name": "Billing migration",
  "key": "BILL",
  "workspaceId": "product"
}
```

### `projects_update`

Renames an existing project. Name is the only mutable field exposed over MCP.

**Scopes:** `projects:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `projectId` | string | yes | 1–128 characters | Project ID |
| `name` | string | yes | 1–200 characters | New project name |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "projectId": "8f14e45f-ceea-467f-a1d0-1b6c0f0f9a11",
  "name": "Billing migration (Q1)"
}
```

### `tasks_create`

Creates a task in a project. Status and priority accept either IDs or human names.

**Scopes:** `projects:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `projectId` | string | yes | 1–128 characters | Project ID |
| `title` | string | yes | 1–200 characters | Task title |
| `description` | string | no | Up to 10,000 characters | Task description, Markdown |
| `status` | string | no | 1–128 characters | Status ID or name, e.g. `Todo`, `Ongoing`, `Done` |
| `priority` | string | no | 1–128 characters | Priority ID or name, e.g. `High`, `Medium` |
| `assigneeId` | string | no | 1–128 characters | User ID from `members_list` |
| `dueDate` | string | no | `^\d{4}-\d{2}-\d{2}$` | Due date |
| `attachments` | array of inline attachments | no | At most 5, each at most 5 MiB | Inline image, PDF, or audio attachments |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "projectId": "8f14e45f-ceea-467f-a1d0-1b6c0f0f9a11",
  "title": "Audit legacy invoices",
  "description": "Check for missing customer references.",
  "status": "Todo",
  "priority": "High",
  "dueDate": "2027-01-15",
  "workspaceId": "product"
}
```

Status and priority resolve the same way as in `tasks_list`. An unknown value is stored as given, which the project may reject; read `projects_list` once and use its IDs if you need certainty.

### `tasks_update`

Updates a task's title, description, status, priority, assignee, due date, or appends attachments. At least one field must be supplied.

**Scopes:** `projects:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `projectId` | string | yes | 1–128 characters | Project ID the task belongs to |
| `taskId` | string | yes | 1–128 characters | Task ID |
| `title` | string | no | 1–200 characters | New title |
| `description` | string | no | Up to 10,000 characters | New description |
| `status` | string | no | 1–128 characters | Status ID or name |
| `priority` | string | no | 1–128 characters | Priority ID or name |
| `assigneeId` | string | no | 1–128 characters | Assignee user ID; replaces the assignee list with this one user |
| `dueDate` | string or null | no | `^\d{4}-\d{2}-\d{2}$` or `null` | New due date; `null` clears it |
| `addAttachments` | array of inline attachments | no | At most 5 per call, each at most 5 MiB | Attachments appended to the task |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "projectId": "8f14e45f-ceea-467f-a1d0-1b6c0f0f9a11",
  "taskId": "3b241101-e2bb-4255-8caf-4136c566a962",
  "status": "Done",
  "dueDate": null
}
```

The task's existing attachments plus the new ones may not exceed 5; a call that would cross that cap is rejected before anything is stored.

## Chat

### `channels_list`

Lists the channels and direct messages in the workspace that you belong to.

**Scopes:** `chat:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |
| `limit` | integer | no | Default 30; 1–50 | Maximum channels |

```json
{
  "workspaceId": "product",
  "limit": 25
}
```

Each channel returns `id`, `name`, `kind`, and `slug`. Channels you have not joined are not listed.

### `messages_list`

Reads recent messages in a channel you belong to, ordered oldest to newest, including attachment references.

**Scopes:** `chat:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `channelId` | string | yes | 1–128 characters | Channel ID from `channels_list` |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |
| `limit` | integer | no | Default 25; 1–50 | Maximum messages |

```json
{
  "channelId": "c-standup",
  "limit": 50
}
```

Each message returns `id`, `userId`, `senderName`, `body`, `attachments`, and `createdAt`. Pass an attachment's `reference` to `chat_attachment_download` to fetch the bytes.

### `messages_send`

Posts a message to a channel you belong to, with optional inline attachments.

**Scopes:** `chat:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `channelId` | string | yes | 1–128 characters | Channel ID from `channels_list` |
| `content` | string | no | Up to 4,000 characters | Message text; optional when attachments are provided |
| `attachments` | array of inline attachments | no | At most 5, each at most 5 MiB | Inline attachments |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "channelId": "c-standup",
  "content": "Nightly run finished: 3 tasks moved to Done.",
  "workspaceId": "product"
}
```

At least one of `content` and `attachments` must be present, and `content` is trimmed before the check. The response returns the new message's `id`, `channelId`, `updatedAt`, and stored `attachments`.

## Files

### `files_list`

Lists readable drive entries inside a folder, or the root folders when `parentId` is omitted.

**Scopes:** `files:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `parentId` | string | no | 1–128 characters | Parent folder ID; omit for root |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |
| `limit` | integer | no | Default 50; 1–100 | Maximum entries |

```json
{
  "parentId": "2a76ce12-90af-4a4e-9f7c-0e2c8b1f6d33",
  "limit": 100
}
```

Entries the user cannot read are filtered out. Each entry returns `id`, `name`, `kind` (`folder`, `doc`, `sheet`, or `upload`), `mimeType`, `sizeBytes`, `parentId`, and `updatedAt`.

### `files_read`

Reads the body of a native document (Markdown) or spreadsheet (JSON). Binary uploads are not readable here.

**Scopes:** `files:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `entryId` | string | yes | 1–128 characters | File entry ID from `files_list` |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "entryId": "0b9c2a44-5f3d-4f1e-8a61-77c2a9d0e5b2"
}
```

The response includes `id`, `name`, `kind`, `format`, and `body`. Calling it on an `upload` entry returns an `invalid_input` error pointing at `files_download_url`, and calling it on a folder returns `invalid_input` as well.

### `files_folder_create`

Creates a folder, at the drive root when `parentId` is omitted.

**Scopes:** `files:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `name` | string | yes | 1–255 characters | Folder name |
| `parentId` | string | no | 1–128 characters | Parent folder ID |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "name": "Q1 reports",
  "workspaceId": "product"
}
```

### `files_doc_create`

Creates a native Markdown document inside a folder.

**Scopes:** `files:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `name` | string | yes | 1–255 characters | Document name |
| `parentId` | string | yes | 1–128 characters | Parent folder ID from `files_list` |
| `body` | string | no | Up to 20,000 characters | Initial Markdown body; empty by default |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "name": "Migration notes",
  "parentId": "2a76ce12-90af-4a4e-9f7c-0e2c8b1f6d33",
  "body": "# Migration notes\n\n- invoices\n- credits\n"
}
```

### `files_sheet_create`

Creates a native spreadsheet inside a folder. The body may be a 2D JSON grid or sheet JSON.

**Scopes:** `files:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `name` | string | yes | 1–255 characters | Spreadsheet name |
| `parentId` | string | yes | 1–128 characters | Parent folder ID from `files_list` |
| `body` | string | no | Up to 20,000 characters | Initial sheet JSON or 2D array |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "name": "Q1 totals",
  "parentId": "2a76ce12-90af-4a4e-9f7c-0e2c8b1f6d33",
  "body": "[[\"Region\",\"Total\"],[\"EU\",\"1200\"],[\"US\",\"2400\"]]"
}
```

The body is parsed, not stored verbatim. A 2D array becomes a grid capped at 1,000 rows and 200 columns, with cells longer than 32 KiB dropped; sheet JSON is normalised to the sheet schema; an empty body seeds a 50 × 12 sheet. Any other valid JSON is stored as given, and a body that is not valid JSON is rejected.

### `files_rename`

Renames a folder, document, or spreadsheet.

**Scopes:** `files:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `entryId` | string | yes | 1–128 characters | File entry ID |
| `name` | string | yes | 1–255 characters | New name |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "entryId": "0b9c2a44-5f3d-4f1e-8a61-77c2a9d0e5b2",
  "name": "Migration notes (final)"
}
```

### `files_content_update`

Replaces the body of a native document or spreadsheet. The entry must already have content, so this works on `doc` and `sheet` entries and not on uploads.

**Scopes:** `files:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `entryId` | string | yes | 1–128 characters | File entry ID |
| `body` | string | yes | Up to 20,000 characters | New body: Markdown for a doc, sheet JSON or a 2D array for a sheet |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "entryId": "9d4b7c31-1a2e-4c58-b3d7-6e0f1a2b3c4d",
  "body": "[[\"Region\",\"Total\"],[\"EU\",\"1250\"],[\"US\",\"2400\"]]"
}
```

The replacement is total: the previous body is discarded. Read the entry with `files_read` first if you only meant to change part of it.

## Downloads and uploads

Signed download URLs last 5 minutes. Generate one at the moment you need it rather than storing it.

### `files_download_url`

Returns a short-lived signed URL for an uploaded binary file, and optionally the bytes themselves for small files.

**Scopes:** `files:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `entryId` | string | yes | 1–128 characters | Uploaded file entry ID from `files_list` |
| `includeContent` | boolean | no | Default false | When true and the file is 5 MiB or smaller, include `contentText` or `contentBase64` |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "entryId": "c41f8a90-6d2b-4b7e-9a15-3f8e2d1c0b7a",
  "includeContent": true
}
```

Text, JSON, CSV, NDJSON, and YAML files come back in `contentText`; everything else in `contentBase64`. Larger files return only `downloadUrl`, `expiresAt`, `mimeType`, and `sizeBytes`. The URL is signed for download, so fetching it returns the bytes with the original filename in `Content-Disposition`.

### `task_attachment_download`

Returns a short-lived signed URL, and optionally the content, for an attachment on a task or a task comment.

**Scopes:** `projects:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `reference` | string | yes | 1–128 characters | Attachment reference from `tasks_list` or `tasks_get` |
| `filename` | string | no | 1–255 characters | Download filename; defaults to `attachment.<ext>` |
| `includeContent` | boolean | no | Default false | Include inline content when 5 MiB or smaller |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "reference": "media:v1:9f2c1b40-3a8e-4d21-8f7b-2c6e5d4a3b19",
  "filename": "invoice.pdf"
}
```

Access is checked against the task's project; an attachment on a project the user cannot read is reported as not found.

### `chat_attachment_download`

Returns a short-lived signed URL, and optionally the content, for a chat message attachment.

**Scopes:** `chat:read`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `reference` | string | yes | 1–128 characters | Attachment reference from `messages_list` |
| `filename` | string | no | 1–255 characters | Download filename; defaults to `attachment.<ext>` |
| `includeContent` | boolean | no | Default false | Include inline content when 5 MiB or smaller |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "reference": "media:v1:5b8e2d17-4c6a-4f39-b0d2-8a1c7e9f3d24",
  "includeContent": true
}
```

Access is checked against channel membership.

### `files_upload`

Uploads a small file — up to 5 MiB — straight into a drive folder, from text or base64.

**Scopes:** `files:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `name` | string | yes | 1–255 characters | File name with extension |
| `parentId` | string | yes | 1–128 characters | Target folder ID from `files_list` |
| `mimeType` | string | no | 1–255 characters | MIME type; defaults to `text/plain` for `contentText` and `application/octet-stream` otherwise |
| `contentBase64` | string | one of the two | 1–7,000,000 characters, decoding to 1 byte–5 MiB | Base64 binary bytes |
| `contentText` | string | one of the two | 1–5,242,880 characters | UTF-8 text content |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

Provide exactly one of `contentBase64` and `contentText`; both or neither is rejected.

```json
{
  "name": "notes.txt",
  "parentId": "2a76ce12-90af-4a4e-9f7c-0e2c8b1f6d33",
  "contentText": "Deploy window: Thursday 22:00 UTC.\n",
  "workspaceId": "product"
}
```

The MIME type must be well-formed and must not be one that would execute if served from the app's origin — `text/html`, `application/xhtml+xml`, `image/svg+xml`, the JavaScript types, and XML types are refused. The destination folder requires editor access. The response returns the created `entry`, its `storageRef`, `mimeType`, and `sizeBytes`.

### `files_upload_begin`

Starts a presigned upload for a binary or large file. You PUT the raw bytes to the returned URL, then call `files_upload_complete`.

**Scopes:** `files:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `name` | string | yes | 1–255 characters | File name with extension |
| `parentId` | string | yes | 1–128 characters | Target folder ID from `files_list` |
| `sizeBytes` | integer | yes | 1 byte–5 GiB | Exact file size in bytes |
| `mimeType` | string | no | 1–255 characters | MIME type; defaults to `application/octet-stream` |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "name": "export.zip",
  "parentId": "2a76ce12-90af-4a4e-9f7c-0e2c8b1f6d33",
  "sizeBytes": 734003200,
  "mimeType": "application/zip",
  "workspaceId": "product"
}
```

The response says which strategy applies:

- `strategy: "single"` returns `upload.url`, `upload.method`, and `upload.headers`. Make one PUT with the exact bytes.
- `strategy: "multipart"` returns `partSize`, `partCount`, and `parts[]`, each with a part number and URL. PUT each exact byte slice to its own URL. At most 100 parts are issued over MCP.

Everything you need to call `files_upload_complete` comes back in the response: `uploadId`, `parentId`, `name`, `mimeType`, `sizeBytes`, and `expiresAt`. `sizeBytes` must be the exact byte count — a PUT whose body differs from it will not complete. The deployment may also enforce a storage ceiling below 5 GiB; exceeding it is rejected at this step.

### `files_upload_complete`

Finalises a presigned upload and creates the drive entry.

**Scopes:** `files:write`.

| Name | Type | Required | Default / bounds | Meaning |
| --- | --- | --- | --- | --- |
| `uploadId` | string | yes | 1–128 characters | `uploadId` returned by `files_upload_begin` |
| `parentId` | string | yes | 1–128 characters | Target folder ID, matching the begin call |
| `name` | string | yes | 1–255 characters | File name with extension |
| `workspaceId` | string | no | 1–128 characters | Workspace ID or slug |

```json
{
  "uploadId": "4f7a2c91-8e3b-4d05-9c6f-1b2a3d4e5f60",
  "parentId": "2a76ce12-90af-4a4e-9f7c-0e2c8b1f6d33",
  "name": "export.zip",
  "workspaceId": "product"
}
```

The upload session must belong to the same workspace and the same user, or it is reported as not found. Completing consumes the session: the stored object is claimed for that destination folder and turned into a drive entry, so the same `uploadId` cannot be used for a second entry. The response returns the created `entry`, `storageRef`, `mimeType`, and `sizeBytes`.

## Failure behaviour

Every tool failure is one of four kinds, and the audit log records the outcome:

| Kind | Meaning | Audit outcome |
| --- | --- | --- |
| `forbidden` | The user may not do this: wrong workspace, no project access, no channel membership, no folder access | `denied` |
| `policy_blocked` | The workspace write policy refuses writes, or MCP is disabled for the workspace | `denied` |
| `not_found` | The referenced row does not exist, is trashed, or is not visible to this user | `error` |
| `invalid_input` | A value failed validation, a required pairing was missing, or the request made no sense | `error` |

Anything unexpected is reported as `tool_error` with a short message, and the details stay in the server log.

## Related

- What each scope unlocks: [Scopes](/docs/mcp/scopes/)
- Why a write tool is missing or refusing: [Write policy](/docs/mcp/write-policy/)
- What gets recorded per call: [Security and audit](/docs/mcp/security-and-audit/)
