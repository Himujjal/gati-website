---
title: "Offline-first, not offline-friendly"
description: "Screens read a local SQLite mirror. Edits land locally first and sync through a durable outbox, with server revision rules."
eyebrow: "Offline-first"
updated: 2026-12-14
---

With no network, Gati opens, screens render, and edits are accepted. This page describes the local mirror, outbox, and conflict rule.

## One scope, one mirror

Account + workspace = scope. Each open scope owns one local database (SQLite device, OPFS browser) — the read path for every screen. Opening a scope is the loading moment; after that screens read the mirror, never fetch. Web mirror requires OPFS + cross-origin-isolated document. No OPFS: app fails, no volatile-memory fallback.

## Writes land locally first

A write updates the mirror, publishes the change for an immediate rerender, persists locally, appends the mutation to a durable outbox, and schedules delivery. The outbox is durable: a queued write survives a tab close and an expired session. A row settles only when the server echoes it back.

- **Rows are whole.** Gati writes full rows, never partial patches.
- **Server fields stay server-owned.** The server stamps revisions; the device clock does not arbitrate.
- **A throw does not prove nothing happened.** The row is pending or was refused. Optimistic writes are not transactional and do not roll back.

## Conflicts have one winner

The server is the authority. Each mutation carries a stable ID and the revision the client believed it was editing. The server applies it conditionally, stamps a strictly newer revision, and echoes the canonical row. A retry of the same mutation returns the row already applied. A stale revision loses; the canonical row replaces the local row and the rejected payload is not replayed.

Deletes are tombstones with a newer revision, so a stale client cannot resurrect a deleted row. A bare `403` or `404` is not treated as evidence that a row is absent. Two simultaneous edits produce one winner, not a field-by-field merge.

## What does not sync

Only table rows sync. Open sheets and tabs, drafts, queued attachment chips, media queues and downloaded files stay on the device or last only for the screen. The local database is a cache of server truth, not a second source.

## What it costs

A Flux-backed list can stay blank rather than show a spinner, because screens do not fetch in the render path. A write that throws may still have landed. Another person's change replaces a row rather than merging with it. See [offline and sync](/docs/getting-started/offline-and-sync/) for the checks.
