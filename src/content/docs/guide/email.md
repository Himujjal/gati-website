---
title: "Email"
description: "IMAP/SMTP conversation view, Gmail and Microsoft 365 sync, shared team inboxes, templates, sequences, and CRM hand-off."
section: "Guide"
order: 80
status: planned
icon: "mail"
updated: 2026-12-14
---

> **Not yet in the public app.** This module is sequenced after Chat, Projects & Tasks, Files and Ask Gati AI. The page describes the intended shape; the roadmap can change.

Gati Email is meant to be the place external mail lands, next to the internal work it belongs to. The same thread a seller reads on a CRM deal is the thread in the inbox; the same thread a support person answers in a shared mailbox is visible to the teammate about to answer it twice. There is no second copy of a message and no screenshot pasted into a record.

The intended order of work is Chat, Projects & Tasks and Files first, then Email, then Calendar, then CRM. Email comes first among the connected modules because CRM's timeline and outreach read its threads.

## Connecting a mailbox

Two connection paths are intended:

- **IMAP/SMTP** for any provider that speaks the standards.
- **Gmail and Microsoft 365** over their APIs, for two-way sync of mail, labels or folders, and sent items.

A connection is per person, and the draft scope is one mailbox per user at launch; shared team inboxes are separate objects, not a second personal mailbox. Settings show the connected account, which folders sync, the sync state, and the last sync time.

Sync is two-way in the sense that matters: mail sent from Gati appears in the provider's Sent folder, and mail sent from the provider appears in Gati in the same thread. A message never exists in only one side's history.

## The conversation view

Mail is read as conversations, not as a list of individual messages. A conversation groups replies by thread headers and subject, keeps quoting intact, and collapses the parts a reader does not need. Drafts are private to their author until sent.

Sending is never fire-and-forget. A message that cannot leave stays in an outbox with the reason and a retry; an expired credential is flagged with a reconnect prompt and sending stays disabled for that account until it is fixed. A temporary rate limit is reported with its retry delay.

Because the suite is offline-first, a thread that has already synced is readable with no connection. Sending while offline is intended to queue rather than error, and each queued message shows its state until it leaves.

## Shared team inboxes

A shared inbox is a workspace object with its own address, such as a sales or support alias, and a set of members. It is not a distribution list: mail arrives once and the team works it together.

Collision detection is the point. While someone is viewing or replying to a conversation, their intention is visible to the other members, so two people do not answer the same customer twice. The draft treats this as presence, not a lock: a second person can still take over deliberately, but not by accident.

Shared inboxes inherit [workspace roles](/docs/guide/workspaces-and-roles/): who may read the inbox, who may send from it, and who may change its members are workspace permissions, not per-message grants.

## Templates and sequences

Templates are reusable messages with merge fields — first name, company, deal amount, owner, meeting link — previewed with real values before sending. Personal and workspace-shared templates are both intended, with shared signatures.

Sequences build on that foundation: enrol a list of contacts, add email, task and call steps in order, and set delays in days or business days. A sequence stops for a person when they reply, when a configured stage changes, or when someone removes them. Per-step and per-sequence results cover sent, opened, clicked, replied and bounced.

Sequences are proposed for the first release but their timing is not settled. The email foundation — threads, templates, tracking, shared inboxes — does not depend on them.

## Snooze, send later and tracking

Snoozing removes a conversation from the inbox until a chosen time, then returns it. Send later holds a composed message until a chosen time. Both are scheduled, so closing the app does not cancel them.

Open and click tracking are opt-in per mailbox, with workspace defaults an admin can set. When a recipient's client blocks tracking pixels, the state reads as unknown rather than as zero opened — the module does not invent a negative result from a missing one.

## Hand-off to CRM

This is why Email is the foundation for [CRM](/docs/guide/crm/). An incoming message is matched to a contact by any saved address, then to a company by domain. Messages sent from a company, contact or deal record land in the same thread the inbox shows, and unmatched threads wait in a needs-linking state.

Tracking, templates and sequences are what CRM outreach is built from, so the two modules share one implementation instead of syncing two mail engines. [Calendar](/docs/guide/calendar/) supplies the meetings that land on the same deal timeline.

## What this page does not promise

Automatic unsubscribe handling, BCC capture, sending windows in each recipient's time zone, and A/B testing are open in the current draft. Shared-inbox assignment rules and per-inbox SLAs are not scoped. Treat the behaviors above as direction, not as a release checklist.
