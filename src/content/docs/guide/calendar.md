---
title: "Calendar"
description: "Suite-level scheduling: events, availability, booking links, two-way Google and Microsoft sync, and agendas built from tasks and docs."
section: "Guide"
order: 70
status: planned
icon: "calendar"
updated: 2026-12-14
---

> **Not yet in the public app.** This module is sequenced after Chat, Projects & Tasks, Files and Ask Gati AI. The page describes the intended shape; the roadmap can change.

Gati Calendar is not a second calendar bolted onto a task app. It is meant to be the suite's single source of events and availability, so Tasks, Files and CRM point at the same event instead of keeping parallel copies. A meeting created from a CRM deal shows up here, an agenda built from tasks links back to those tasks, and a booking link answers with the same availability the team sees internally.

The intended order of work is Chat, Projects & Tasks and Files first, then Email, then Calendar, then CRM. Calendar comes after Email because CRM's meeting records build on both, and because the foundation modules already supply the identity, task links and file links an event needs.

## Events

An event belongs to a workspace and carries a title, time range, time zone, location or meeting link, organizer, participants, and an optional description. Participants are workspace members, external invitees with an email address, or both.

Because the suite is offline-first, an event is read from the local mirror and rendered before the network answers. Accepting, declining or moving an event writes locally first and shows a per-item sync state, the same way every other module does. Creating an event while offline is intended to work; the event reconciles when the connection returns.

Two suite-level rules apply here as they do elsewhere: access follows [workspace roles and membership](/docs/guide/workspaces-and-roles/), and a deleted event goes to the one workspace recycle bin rather than disappearing immediately.

## Availability and booking links

Availability is derived from working hours, time zone, and the calendars a person has connected. Two kinds of booking page are intended:

- **Personal** — one person's page, taking slots from their own availability.
- **Round-robin** — a team page that assigns an incoming booking to whichever eligible member is free, rather than offering the same slot to everyone.

Both expose only slots that survive the organizer's availability rules and existing commitments, and both offer alternatives when a requested slot is taken. Booking pages are public by design: they are the one part of this module an anonymous visitor can use.

Booking links are later in the plan than sync. The current product draft puts public booking, availability overlays and round-robin assignment in the follow-up phase, with connected-calendar sync and meeting records first. Treat the booking page as intended, not as the first thing that ships.

## Two-way external sync

Google Calendar and Microsoft 365 calendars are intended to sync in both directions. What is created or moved in Gati appears in the external calendar, and what arrives from the provider appears in Gati, so a team does not have to abandon invites that originate elsewhere.

Sync is per connection: a person chooses which calendars sync and which one is the default for meetings. Events that exist only externally render in a lighter style so the distinction stays visible.

Conflicts are reported, not resolved silently. When two events overlap, the intended behavior is a warning — an overlap notice with the other event named — rather than the app quietly moving something. Times are stored with their time zone and shown in each attendee's local time, so a booking made in one zone reads correctly in another.

## Agendas from tasks and docs

An event can carry an agenda assembled from work that already exists: tasks pulled in from Projects & Tasks and documents from Files. The agenda is a view onto those items, not a copy — completing a task in the agenda completes the task.

The reverse direction matters as much. Action items captured during or after a meeting are intended to become tasks in a chosen project, with the event linked as context, so meeting output does not end up in a note nobody reads.

## Meetings become CRM records

For teams using [CRM](/docs/guide/crm/), a synced event can become a meeting record: host, participants, related company, contact or deal, agenda, notes, and status. Scheduling a CRM meeting creates the calendar event, and edits or cancellations on either side update the linked item on the other.

When an external attendee matches a known contact, the intended prompt is to create a meeting record or link the event to a deal, rather than filing it automatically. The event stays the calendar's object; the meeting record is CRM's projection of it. Nothing is duplicated into a separate store.

## What this page does not promise

Reminders, digest timing, room and resource booking, and per-attendee scheduling rules are not settled. The product draft treats notification channels and booking buffers as follow-up items, and resource booking appears only as a capability idea.

Calendar arrives with the suite, after the foundation modules. Until then, the [Email](/docs/guide/email/) and [CRM](/docs/guide/crm/) pages describe the same dependencies from their side.
