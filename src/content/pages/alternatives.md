---
title: "What Gati replaces"
description: "What each module replaces, contracts to check, and where Gati is not the answer."
eyebrow: "Alternatives"
updated: 2026-12-14
---

> **Pre-release.** Gati launches January 1, 2027. Chat, Projects & Tasks, Files and Ask Gati AI are in active development; Email, Calendar and CRM are planned.

## What one workspace replaces

| Job | Usually bought | Gati |
| --- | --- | --- |
| Chat | Slack, Teams | Channels, DMs, quoted replies, reactions, pins, read state, task from message |
| Projects/tasks | Linear, Jira, Asana | Board/five-level tree, workflows, five priorities, milestones, blockers |
| Files/docs | Drive, Notion | One tree, uploads to 2 GiB, Docs/Sheets; spaces, Slides, version history, expiring links not in current build |
| Scheduling | Calendar apps | Events, availability, booking links: planned |
| Mail | Gmail add-on | IMAP/SMTP, shared inboxes: planned |
| Customers | HubSpot, Pipedrive | Companies, contacts, pipelines: planned |
| AI | Tool add-ons | BYOK agent, same permissions, approval before writes |

## Compare contracts, not feature counts

1. **Who can see what:** Every active Files member is editor by default. Restricted narrows a folder/file to its owner plus grants on it or descendants.
2. **Network drops:** Screens read local SQLite mirror; edits land locally first, outbox delivers later.
3. **Agent authority:** AI/MCP run as signed-in user, not service account. Item permission applies; AI writes need approval.
4. **How you leave:** Portable SQLite/PostgreSQL storage and self-hosting let you run it yourself and take your data with you.

## If you are leaving a specific tool

Be skeptical of migration claims without an importer. CSV import/export is described for the planned CRM only. Slack, Notion, Drive and HubSpot importers are not built. See [documentation](/docs/).

## Where Gati is not the answer

- **Deep integrations now:** Fewer native integrations; one MCP server instead.
- **Voice/video calls:** Chat has voice notes, not calls.
- **Certificate today:** No SOC 2/ISO 27001 report published.
- **Calendar/Email/CRM now:** Planned, sequenced after foundation modules.

## Evaluate it

1. Run `bun run setup`, then `bun dev` (SQLite default).
2. Create a workspace, invite a second account, and try reading a personal project from it.
3. Go offline on second device, edit, watch row settle on reconnect.
4. Test MCP read-only key (write refused). Read backup procedure in [deployment](/docs/self-hosting/deployment/).

## Keep reading

- [Offline-first](/offline-first/)
- [Self-hosted](/self-hosted/)
- [Security](/security/)
