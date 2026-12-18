---
title: "Workspaces & roles"
description: "Workspace membership, owner/admin/member ranks, invites, the personal project, My Files, the 30-day bin, and where MCP write policy sits."
section: "Guide"
order: 10
icon: "users"
updated: 2026-12-14
---

A workspace is the top-level container in Gati: the channels, projects, drive entries and settings its members share, and the sync partition every client mirrors. Opening one opens a scope; every read after that is local. It resolves by id or public slug; an unknown or deleted workspace answers like one you are not in.

One account can hold several workspaces; the sidebar switcher changes the active one.

## What a new workspace starts with

Creation is one transaction. It seeds:

| Seeded | Detail |
| --- | --- |
| Owner membership | The creator joins as `owner` |
| `#general` | A public default channel, protected from deletion; members are auto-joined to default channels |
| `My Files` | One root folder in the drive — an ordinary folder row with no parent |
| Personal project | One per member, created with their membership row |

## Workspace roles

Three roles, ranked: a route asks for a minimum rank.

| Role | Rank | What it can do |
| --- | --- | --- |
| `owner` | 3 | Everything an admin can do, plus delete the workspace |
| `admin` | 2 | Rename the workspace, create, resend and revoke invites, add members, change a role, remove members, change the MCP write policy |
| `member` | 1 | Work inside the channels, projects and folders they can access |

Two invariants hold on the server, not only in the UI. An owner cannot be demoted or removed, and no route assigns a second owner — those attempts answer `Cannot demote workspace owner`, `Cannot remove workspace owner`, `Cannot assign workspace owner`. A workspace always has exactly one owner: its creator.

Removing a member tombstones their channel memberships in the same transaction; a channel they administered alone passes to its longest-standing remaining member.

> **Note.** Workspace rank is not a key to everything. An admin or owner can *read* a team project they do not belong to, but has no implicit write access there, and no implicit channel access — chat always requires an active channel membership.

## Per-module roles

Roles are per surface. Workspace rank never substitutes for the surface's own rule.

| Surface | Roles | Rule |
| --- | --- | --- |
| Channels | `admin`, `member` | Channel admins moderate messages, manage membership and archive. A live channel keeps at least one admin, so removing the last one is refused with `409 last_admin` |
| Projects | `admin`, `member` | Project admins delete the project and purge binned tasks. A workspace admin or owner also counts as a project admin — except on a personal project |
| Files | `viewer`, `editor` | Every member is an `editor` by default. A `restricted` folder replaces that with its owner plus named grants |

Files v1 has no `space` rows yet, so the access ceiling is the workspace itself. Only an owner or an explicitly granted editor can change a folder's sharing; a baseline editor can read and write but not administer, otherwise any member could restrict a workspace folder and lock everyone out. See [Files & docs](/docs/guide/files-and-docs/).

## Invitations

Invites are email-bound and single-use. Open **Settings → Invite members**, enter addresses, and send. Each pending invite then offers **Copy link**: `https://app.usegati.com/invite/<invite id>` on web, `gati://invite/<invite id>` in the app.

| Limit | Value |
| --- | --- |
| Expiry | 7 days from creation or resend |
| Pending invites per workspace | 20 |
| Uses per invite | One, for the invited address only |
| Duplicate address | Skipped, not re-created |

`Resend` pushes expiry out another seven days; `Revoke` tombstones the invite and its link stops resolving. Preview and join are accepted only for the signed-in account whose email matches, so a forwarded link does nothing for anyone else. A used invite answers "already used"; a revoked or expired one says so instead of 404-ing.

Joining commits the membership, the consumed invite, the personal project and default-channel membership in one transaction.

> **Note.** Sending an invite records it and gives you a link to share. This build has no mail transport in the invite path, so Gati does not deliver the email for you.

## The personal project

Every member owns exactly one personal project, created in the same transaction as their membership.

- It is readable only by its owner, with no admin exception: a workspace owner cannot open someone else's personal project, and the client checks this before any fail-open branch so an unresolved role cannot leak private work.
- It has no members; adding one is refused.
- Its tasks are always assigned to the owner, and a task moved into it has foreign assignees stripped.
- It cannot be deleted (`personal_project_undeletable`).
- Its key derives from your display name, falling back to your email local part, then `ME`.

## My Files

`My Files` is the drive's first root folder, seeded with the workspace. It is a normal folder: rename, nest, trash, or add other top-level folders beside it. Nothing treats the name as special.

It is also not private: under the default Files rule every member is an editor of the whole tree, so `My Files` stays shared until you make a folder inside it `restricted` and grant named members. For somewhere only you can see, use your personal project.

## The bin

Deleting a task bins it — for a parent task, the whole branch — rather than purging it. The bin is one workspace-wide screen at `/settings/bin` — routable, though not yet listed in Settings — and it is a server read: binned rows are evicted from every client mirror.

| Behaviour | Detail |
| --- | --- |
| Retention | 30 days from the delete, stamped on the row as `purgeAfter` |
| Restore | Any member; restoring a parent brings its branch back |
| Permanent delete | Admin or owner only, behind a typed confirmation |
| Files | A separate trash at `/files/trash`, with its own 30-day sweep and an empty-trash action |

`Purge` asks you to type the entity name — `task` or `milestone` — before it runs. It is a hard delete with no tombstone: the row and its activity rows are gone. Nothing sweeps expired task rows on its own in this build, so a binned row stays restorable until someone purges it; the Files trash does have a scheduled sweeper.

## MCP write policy

Where an AI client may write is a workspace setting, not a per-agent one. The MCP screen offers **Read & Write**, **Read-only** and **Disabled**, and only a workspace admin or owner can change it. The effective policy is the stricter of that value and any instance-level environment override: `disabled` anywhere wins, and `read_only` from either side caps everything below it. Under the two restrictive modes write tools disappear from `tools/list` and are refused if called anyway, while read tools keep working subject to the key's scopes — the gates are independent, so a key holding `projects:write` still cannot write in a read-only workspace. See [MCP write policy](/docs/mcp/write-policy/) and [MCP scopes](/docs/mcp/scopes/).
