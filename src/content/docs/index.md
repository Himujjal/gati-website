---
title: "Gati documentation"
description: "The Gati manual: getting started, module guides, the MCP server, and self-hosting the open-source work suite."
section: "Overview"
order: 10
status: stable
---

Gati is an open-source, offline-first work suite: chat, projects and tasks, files with docs and sheets, and a bring-your-own-key AI assistant, inside one workspace with one identity and one permission model. Every screen renders from a local SQLite mirror, so the app works offline and applies your edits immediately.

The source is public now and the core suite is in active development. The full open-source release is January 1, 2027. You can use the hosted app at [app.usegati.com](https://app.usegati.com) today, or run the whole stack from source.

## What this manual covers

The manual is organised into four areas.

**Getting started** — what the suite is, how to run it locally, how to create your first workspace, and how offline sync works. Start here:

- [What is Gati](/docs/getting-started/what-is-gati/) — the seven modules, the shared contracts, and how the pieces fit.
- [Run Gati locally](/docs/getting-started/run-locally/) — setup, `bun dev`, ports, storage, and first-run problems.
- [Your first workspace](/docs/getting-started/first-workspace/) — signing up, creating a workspace, inviting people.
- [Offline and sync](/docs/getting-started/offline-and-sync/) — the local mirror, the outbox, per-item sync state, and conflicts.

**Module guides** — one page per surface: Chat, Projects & Tasks, Files with Docs and Sheets, and Ask Gati AI. Each covers what the module does, what it stores, and where its limits are.

**MCP** — the Model Context Protocol server at `https://api.usegati.com/mcp`, which lets a client such as Claude Code, Claude Desktop, Antigravity, or Cursor read and write a workspace under the permissions you grant it, over OAuth 2.1 or an API key.

**Self-hosting** — running the API and web app yourself, with embedded SQLite for a single instance or PostgreSQL for a distributed one, and either the embedded object store or an S3-compatible bucket.

## Status of the suite

> **Not yet in the public app.** Calendar, Email, and CRM are designed and sequenced after the foundation modules, and they are not in the app you can sign into today. The repository has no implementation for them, so treat anything you read about them as direction, not behaviour.

The modules in source are Chat, Projects & Tasks, Files with Docs and Sheets, and the AI assistant. The app's navigation shows those, plus Search, Updates, and Settings.

## Where the facts come from

Every page describes behaviour you can check in the source at [git.aiapps.cool/ghost-n-steel/gati-app](https://git.aiapps.cool/ghost-n-steel/gati-app). Where a page states a limit — a file size ceiling, an invite lifetime — that number is the one in the code; when the two disagree, the code is right.
