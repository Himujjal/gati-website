---
title: "Gati documentation"
description: "The Gati manual: getting started, module guides, the MCP server, and self-hosting the work suite."
section: "Overview"
order: 10
status: stable
icon: "home"
updated: 2026-12-14
---

Gati is an offline-first work suite: chat, projects and tasks, files with docs and sheets, and a bring-your-own-key AI assistant, inside one workspace with one identity and one permission model. Every screen renders from a local SQLite mirror, so the app works offline and applies your edits immediately.

The core suite is in active development and the full release is January 1, 2027. You can use the hosted app at [app.usegati.com](https://app.usegati.com) today, or run the whole stack on your own hardware.

## What this manual covers

The manual is organised into four areas.

::::cards
:::card{title="Getting started" href="/docs/getting-started/" icon="rocket"}
What the suite is, how to run it locally, how to create your first workspace, and how offline sync works.
:::

:::card{title="Module guides" href="/docs/guide/" icon="book-open"}
One page per surface: Chat, Projects & Tasks, Files with Docs and Sheets, and Ask Gati AI. Each covers what the module does, what it stores, and where its limits are.
:::

:::card{title="MCP & agents" href="/docs/mcp/" icon="plug"}
The Model Context Protocol server at `https://api.usegati.com/mcp`, which lets a client such as Claude Code, Claude Desktop, Antigravity, or Cursor read and write a workspace under the permissions you grant it, over OAuth 2.1 or an API key.
:::

:::card{title="Self-hosting" href="/docs/self-hosting/" icon="server"}
Run the API and web app yourself, with embedded SQLite for a single instance or PostgreSQL for a distributed one, and either the embedded object store or an S3-compatible bucket.
:::
::::

Start here:

- [What is Gati](/docs/getting-started/what-is-gati/) — the seven modules, the shared contracts, and how the pieces fit.
- [Run Gati locally](/docs/getting-started/run-locally/) — setup, `bun dev`, ports, storage, and first-run problems.
- [Your first workspace](/docs/getting-started/first-workspace/) — signing up, creating a workspace, inviting people.
- [Offline and sync](/docs/getting-started/offline-and-sync/) — the local mirror, the outbox, per-item sync state, and conflicts.

## Status of the suite

> **Not yet in the public app.** Calendar, Email, and CRM are designed and sequenced after the foundation modules, and they are not in the app you can sign into today. The app has no implementation for them yet, so treat anything you read about them as direction, not behaviour.

The modules shipped in the app are Chat, Projects & Tasks, Files with Docs and Sheets, and the AI assistant. The app's navigation shows those, plus Search, Updates, and Settings.

## Where the facts come from

Every page describes behaviour as the app implements it. Where a page states a limit — a file size ceiling, an invite lifetime — that number is the one in the code; when the two disagree, the code is right.
