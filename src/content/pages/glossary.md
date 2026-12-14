---
title: "Gati glossary"
description: "Workspace, Files, tasks, sync, BYOK and MCP terms."
eyebrow: "Glossary"
updated: 2026-12-14
---

## Workspace

**Workspace** — The top-level team container: members, channels, projects, files, settings.

**Scope** — Account + workspace, with exactly one local database per open scope.

**Workspace role** — Owner, admin or member. Rank gates workspace actions; it does not grant channel membership.

**Personal project** — One per member, readable only by its owner, with no admin exception.

**My Files** — The seeded root folder in Files. It is ordinary and shared, not private.

**Workspace bin** — Deleted tasks/milestones; `purgeAfter` = delete+30d. Restore/purge separate; permanent delete admin/owner only. No auto-sweep here. Files trash separate.

## Files

**Restricted** — Folder/file mode limiting access to owner + grants on it/descendants.

**Owner** — In Files, the creator of an entry or an ancestor. The workspace owner is protected owner of every root.

**Editor and viewer** — Editor by default for every active member. Viewer grants apply only inside a restricted subtree. No commenter role.

**Publication** — Doc/sheet snapshot at stable `/p/:token`. Edits don't update; rotating token kills URL.

## Projects

**Project** — A container for tasks with its own workflow statuses and labels.

**Workflow status** — An editable name mapped to backlog, unstarted, started, completed or canceled.

**Priority** — Five fixed ranks per project; rank 5 is No priority.

**Milestone** — A project record with a start-to-due range that tasks attach to. Rollups count attached, non-archived tasks.

**Blocker** — A same-project task listed in another task's `blockedBy`.

## Sync

**Local mirror** — The per-scope SQLite database screens read from: OPFS on the web, native SQLite on a device.

**Flux** — Sync engine owning mirror, outbox, revisions.

**Outbox** — Durable queue of local mutations; survives tab close/expired session.

**Pending** — Row queue depth incl. dependents. Not server acceptance.

**Revision and tombstone** — Revision: the server-stamped row version; newest wins. Tombstone: a delete row with a newer revision.

## AI/MCP

**BYOK** — Bring your own key against the operator's endpoint, stored encrypted. No per-user provider URL.

**Ask Gati AI** — The cross-module agent. Answers are prose; writes need approval.

**MCP scope** — One of nine credential permissions (six read, three write). Scopes gate features, not rows.

**Write policy** — Workspace mode for MCP writes: `enabled`, `read_only` or `disabled`. A deployment setting can cap it.

**Audit log** — One row per MCP call: user, workspace, credential, tool, outcome, error, duration, time; kept 90d.

## Related

- [Documentation](/docs/)
- [Offline-first](/offline-first/)
- [Security](/security/)
