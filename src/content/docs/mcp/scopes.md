---
title: "Scopes"
description: "Every Gati MCP scope, the read-only and full-access presets, and how scope checks combine with workspace membership and item permissions."
section: "MCP"
order: 30
icon: "key"
updated: 2026-12-14
---

A scope is a permission attached to a credential. It says what the credential may attempt in a workspace. It never grants more than the user behind the credential already has — see [Scope checks and real permissions](#scope-checks-and-real-permissions).

Nine scopes exist. Six are read scopes, three are write scopes.

| Scope | Mode | Group | What it grants |
| --- | --- | --- | --- |
| `workspaces:read` | read | Workspace | List workspaces you belong to and inspect connection status. |
| `members:read` | read | Workspace | List active members and roles in the workspace. |
| `search:read` | read | Search | Search across readable projects, tasks, files, and channels. |
| `projects:read` | read | Projects | Read projects, statuses, priorities, milestones, tasks, and task attachments. |
| `projects:write` | write | Projects | Create or rename projects and create or update tasks and task attachments. |
| `chat:read` | read | Chat | List channels you belong to, read messages, and download message attachments. |
| `chat:write` | write | Chat | Post messages and attachments to channels you belong to. |
| `files:read` | read | Files | List folders, read native documents and spreadsheets, and download uploaded files. |
| `files:write` | write | Files | Create folders, documents, and sheets, upload files, rename entries, and update contents. |

## Which tools a scope unlocks

A tool is registered only when the credential holds every scope that tool requires. One scope maps to several tools; one tool never needs more than one scope, except `workspace_search`, described below.

| Scope | Tools |
| --- | --- |
| *(none required)* | `gati_whoami` |
| `workspaces:read` | `workspaces_list` |
| `members:read` | `members_list` |
| `search:read` | `workspace_search` |
| `projects:read` | `projects_list`, `tasks_list`, `tasks_get`, `task_attachment_download` |
| `projects:write` | `projects_create`, `projects_update`, `tasks_create`, `tasks_update` |
| `chat:read` | `channels_list`, `messages_list`, `chat_attachment_download` |
| `chat:write` | `messages_send` |
| `files:read` | `files_list`, `files_read`, `files_download_url` |
| `files:write` | `files_folder_create`, `files_doc_create`, `files_sheet_create`, `files_rename`, `files_content_update`, `files_upload`, `files_upload_begin`, `files_upload_complete` |

Two consequences worth knowing:

- **Renaming text is not renaming everything.** `projects:write` can create and rename projects and create and update tasks, but there is no MCP tool for deleting a project or a task, and no tool for deleting a file. A write scope does not imply a delete path.
- **Read and write are separate.** A credential with `files:write` but not `files:read` can still write into a folder it cannot list, because the write tools resolve the target folder directly from the ID you pass. Grant both if the agent is meant to browse and then write.

## Presets

The create-key form in Settings → Integrations → MCP Server offers three presets. OAuth consent offers the same scope list individually.

| Preset | Scopes | Tools |
| --- | --- | --- |
| Read-only | All six read scopes | 14 read tools |
| Read & Write | All nine scopes | All 27 tools |
| Custom | Any subset you tick | Whatever that subset unlocks |

Read-only is the six read scopes: `workspaces:read`, `members:read`, `search:read`, `projects:read`, `chat:read`, `files:read`. Full access is all nine.

> **Note.** Read-only is a scope decision and stays in force even if the workspace write policy is `enabled`: the write tools are never registered, so the agent cannot see them at all. The opposite combination also works — full scopes in a `read_only` workspace — and there the write tools are registered but blocked at call time. See [Write policy](/docs/mcp/write-policy/).

## `workspace_search` and nested scopes

`workspace_search` requires `search:read`. It then filters each domain by the read scope that domain needs:

| Domain | Also needs |
| --- | --- |
| `projects` | `projects:read` |
| `files` | `files:read` |
| `chat` | `chat:read` |

A credential with `search:read` and `chat:read` only will search chat and return empty `projects` and `files` arrays. No error is raised; the domain is simply skipped. That is deliberate, because it lets a narrow credential use one search entry point without leaking that unreadable domains exist.

## Scope checks and real permissions

Authorization is layered. A call passes only if all three layers allow it.

1. **Scope.** The credential must hold every scope the tool requires. This is evaluated before the tool is even registered, so a missing scope means the tool is absent from `tools/list`.
2. **Workspace membership.** The resolved workspace must exist and the user must be an active member. A credential bound to one workspace that is asked for another is rejected with "Token is bound to a different workspace". A workspace the user does not belong to returns "Workspace not found or access denied" — the same message as a workspace that does not exist, so workspace IDs cannot be probed.
3. **Item permission.** Every item is checked with the same rules the app uses:
   - Projects and tasks go through the project read/write permission check, so a private project the user cannot open is invisible to `projects_list` and yields "Project not found or access denied" everywhere else.
   - Chat channels and messages require current channel membership. `channels_list` returns only channels the user has joined.
   - Drive entries go through the entry access resolver, and a trashed entry or one with a trashed ancestor is treated as missing. Uploads require editor access to the destination folder.

A scope is therefore a ceiling, not a key. Holding `projects:read` does not reveal a project the user is not on; holding `files:write` does not allow writing into a folder the user can only view.

## What happens without the scope

Two distinct behaviours, both fail closed:

- **The tool is not listed.** `tools/list` returns only the tools the credential can call. Most agents never attempt anything else, which is why a missing scope usually shows up as "the tool isn't there" rather than as an error.
- **A direct call fails.** If a client calls a tool name that was never registered for this credential, the request fails at the protocol layer. There is no partial execution and no silent downgrade.

Write tools behave differently under a non-`enabled` workspace policy, and that case is covered in [Write policy](/docs/mcp/write-policy/): for a credential bound to the workspace the write tools are not registered either, and when an unbound credential reaches the workspace, the call is answered with an explicit policy error.

## Choosing scopes

| Agent | Suggested scopes |
| --- | --- |
| Research or Q&A over one workspace | Read-only, bound to that workspace |
| Standup and status reporting | `members:read`, `projects:read`, `chat:read` |
| Ticket triage that files issues | `projects:read`, `projects:write`, `members:read` |
| Note-taking that saves summaries to the drive | `files:read`, `files:write` |
| Full automation you supervise closely | Read & Write, with an expiry |

Grant the smallest set that makes the agent useful, bind a workspace when the agent only needs one, and set an expiry on keys that run unattended. Then check the [audit log](/docs/mcp/security-and-audit/) after the first session to see what it actually called.
