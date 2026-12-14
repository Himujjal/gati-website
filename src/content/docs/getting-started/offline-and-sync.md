---
title: "Offline and sync"
description: "How Gati's offline-first layer works: the local mirror, optimistic writes, the outbox, per-item sync state, and conflicts."
section: "Getting started"
order: 40
status: stable
---

Gati is offline-first in the literal sense: with no network, the app opens, every screen renders, and edits are accepted. This page explains the machinery behind that, so you can reason about a row that is slow to appear or a write that is queued.

## One scope, one mirror

An *account* plus a *workspace* is a scope. Each open scope owns exactly one local SQLite database — OPFS in the browser, native SQLite on a device — and that database is the read path for every screen. On the web the mirror requires OPFS and a cross-origin-isolated document; if OPFS is unavailable the app fails rather than quietly using memory that would not survive a reload.

Opening a scope is the loading moment. Every table that can load itself does so then: workspace-wide tables in one scan, child collections as one partition per parent row, and server-owned directories as a complete replacement snapshot. After that, screens read the mirror and never fetch. There is no request in a render path, which is why a Flux-backed list stays blank for a moment instead of showing a spinner. Loaders belong to genuinely remote work: AI generation, media transfer, one-shot commands.

## Writes land locally first

A write is an imperative on a table: `upsert(row)` or `remove(id)`. It updates the mirror, publishes the change so the UI re-renders at once, persists it locally, appends the mutation to a durable outbox, and schedules delivery in the background.

Three consequences matter:

- **The row is whole.** Gati writes full rows, never partial patches, so the mirror never has to merge two half-truths.
- **Server-owned fields stay server-owned.** A revision field like `updatedAt` is stamped by the server. The device clock never arbitrates anything.
- **A throw does not mean "nothing happened".** It means the row is pending or was refused. Optimistic writes are not transactional, and nothing rolls back by itself.

Because the outbox is durable, closing the tab does not lose a queued write. Delivery is the outbox's job: it retries network errors, rate limits, and server errors with persisted backoff, and keeps the queue through an expired session rather than dropping your work.

## Per-item sync state

You can ask the engine about one row directly:

```ts
// @flux/table-store and the table handle
const { pending, count } = await tasks.getPendingStatus(taskId);
const status = tasks.usePendingStatus(taskId); // the same state, reactively
```

`pending` measures queue depth, including dependent revisions queued behind the row. It is not proof of server acceptance. A row settles only when the server echoes it back — or is refused, which rejects without deleting the row from your mirror.

Table status carries two independent signals. `isLoaded` says the mirror has data; `accessStatus` says whether your access to it has been verified (`verified`, `unverified`, `revoked`). Cached rows are readable while unverified, but ordinary writes need verified access — that is why a workspace opens instantly from disk and stays read-only until validation completes.

## Reconnect and the tail socket

Other people's changes arrive two ways. A WebSocket tail pushes committed rows as they happen, which is fast but best-effort: frames are not a durable event stream and cannot be replayed. The safety net is a fenced catch-up scan. A socket reconnect triggers one, and it is the only automatic trigger — a foregrounded tab does not bootstrap on its own, because a hidden tab still receives frames.

A catch-up scan pages through rows changed since the last cursor, including deletions, and validates that the fence and access generation are stable. The cursor advances only when a page says it is done, so an interrupted scan retries from the previous cursor instead of leaving a permanent gap. Gati configures a socket, so all of this is automatic.

## Conflicts

The server is the authority. Every mutation carries a stable mutation id and the revision the client believed it was editing. The server applies it conditionally, stamps a strictly newer revision, and echoes the canonical row. That produces three outcomes:

| Outcome | What happens |
| --- | --- |
| Applied | The canonical row replaces the optimistic one; the revision moves forward. |
| Duplicate | A retry of the same mutation. The server answers with the row it already applied. |
| Conflict | Someone else's revision won. The canonical row is reconciled into the mirror; the rejected local payload is not silently replayed. |

Deletes are tombstones with their own newer revision, so a stale client cannot resurrect a deleted row by writing an older one. A bare `403` or `404` is not evidence that a row is absent, and the engine does not treat it as one — which is why an access problem never turns into a quiet local delete.

For sync questions, the rule is: the newest server revision wins, and only the server assigns revisions. Two simultaneous edits to one row produce one winner, not a field-by-field merge.

## What is not synced

Only table rows sync. Everything else stays on the device or dies with the screen:

- Component state — an open sheet, a selected tab, a draft message.
- Cross-screen local state — view preferences and transient write errors, kept in local observables and persisted, if at all, in device storage.
- The attachment composer — queued chips are local work and do not survive leaving the composer.
- Media transfer queues — job records, staged bytes, and downloaded files live locally; a signed URL is minted per attempt and never stored in a synced row.
- The local database itself is a cache of server truth, not a second source of it.

## When data does not appear

| Symptom | First thing to check |
| --- | --- |
| A list stays blank | Whether the table is registered for the app's sync scope, and whether the scope is the workspace you think it is. |
| Rows arrive only later | Whether the table loads at scope open or waits for a partition to open. |
| A write looks ignored | Its pending status — queued is not the same as refused. |
| Another device never sees a change | The server's revision stamp, the tombstone in the delta, and whether the recipient was authorized for the broadcast. |

The mechanics are in `packages/flux/README.md` in the [repository](https://git.aiapps.cool/ghost-n-steel/gati-app), and the app's doctrine on which tier of state a value belongs to is in `documentation/state-management.md` beside it.
