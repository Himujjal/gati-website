---
title: "What is Gati"
description: "Seven modules in one workspace, one permission model, one 30-day bin, and an offline-first SQLite mirror synced by Flux."
section: "Getting started"
order: 10
status: stable
---

> **Not yet in the public app.** Calendar, Email, and CRM have no implementation in the repository yet. They are sequenced after the foundation modules — Chat, Projects, and Files establish identity, permissions, the bin, and offline sync — so treat anything below about them as the intended design.

Gati is one workspace instead of seven subscriptions. Chat, projects and tasks, files with docs and sheets, calendar, email, CRM, and an AI assistant share a single identity, a single permission model, one workspace bin, and a single offline-first data layer. Ghost & Steel builds it in the open; the source is public now and the full open-source release is January 1, 2027.

## The seven modules

| Module | What it is | In the public app |
| --- | --- | --- |
| Chat | Text channels and direct messages, with attachments, voice messages, polls, forwarding, and read receipts | Yes |
| Projects & Tasks | Kanban board and a five-level nested task tree, milestones, comments, activity feed, custom views, project docs | Yes |
| Files | Folder tree with docs, sheets, and uploaded files; sharing and read-only publications; global search | Yes |
| Ask Gati AI | Conversations that can read and write your workspace through reviewed tools, with approval before any write | Yes, when the AI package is enabled |
| Calendar | Suite events, availability, booking links | No — planned |
| Email | IMAP/SMTP and two-way Gmail/Microsoft 365 sync, shared inboxes | No — planned |
| CRM | Deals, pipelines, timelines, reports | No — planned |

## One workspace identity, one permission model

Every module reads the same workspace membership. Roles are ranked `owner > admin > member` (`src/kernel/kernel-roles.ts`), and a route declares the minimum role it needs. On top of that, modules carry their own roles: a project has `admin` and `member`, a channel has `admin` and `member`. Channel access is deliberately stricter than workspace access — a workspace admin or owner gets no implicit entry to a channel, so a channel route checks channel membership separately.

Two places opt out of the workspace baseline on purpose, and they are not the same. Your personal project (`is_personal = 1`) is readable only by its owner — no admin, no workspace owner. Your private files folder is a `restricted` root, so members cannot read it, admins included; the workspace owner still can, because ownership of a root folder outranks a restriction, and so can anyone you name on it. One rule (`resolveFileAccess`) answers for the client, the server, and the share dialog alike.

## One 30-day recycle bin

Deleting a task or a milestone moves it to the workspace bin. Rows carry a `purgeAfter` timestamp of delete plus 30 days (`src/kernel/kernel-trash.ts`); the bin lists them from the server because binned rows are evicted from every client mirror, and the two actions are restore and purge. Permanent delete is offered only to admins and owners. The bin is a registry (`registerTrashable`) rather than a Projects screen, so docs, slides, calendar events, or mail each become a registry entry when they exist. Files keeps its own `Trash` for drive entries, with its own empty action.

## Offline first

Each account-and-workspace pair is a *scope*, and each scope owns one local SQLite mirror: OPFS in the browser, native SQLite on device (`src/AGENTS.md`). Screens read the mirror rather than the network, writes apply to the mirror first and queue in an outbox, and the Flux engine flushes them in the background while a WebSocket tail delivers other people's committed rows. If you are offline, the app still opens, still renders, and still accepts edits. The full model is in [Offline and sync](/docs/getting-started/offline-and-sync/).

## One codebase, three clients

The client is one Expo application: iOS and Android from native builds, the web app through `react-native-web`. Native modules (`op-sqlite`, `react-native-mmkv`, `@westack/flux-transfer`) mean development builds — Expo Go cannot run it.

## A portable server and storage

The API is an Elysia application whose SQL goes through a portable layer (`@samanya/server/db`) with `?` placeholders. That layer runs on embedded SQLite for a single instance, or on PostgreSQL when `SERVER_PROFILE=distributed`, without changing feature queries. Media bytes go to an embedded SQLite object store or to any S3-compatible bucket, chosen by `MEDIA_STORAGE` and the `S3_*` variables. A local run needs no Docker by default; a distributed deployment uses PostgreSQL for jobs, realtime fan-out, and search indexes instead of Redis.

## Open source

The app, the sync engine, the component library, and the server library all live in one public repository at [git.aiapps.cool/ghost-n-steel/gati-app](https://git.aiapps.cool/ghost-n-steel/gati-app). You can read it, fork it, or run it on your machine — [Run Gati locally](/docs/getting-started/run-locally/) covers that — and the hosted instance is at [app.usegati.com](https://app.usegati.com).
