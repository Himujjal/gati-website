---
title: "CRM"
description: "Companies, contacts, and multi-pipeline deals connected to the same email threads, meetings, files, and tasks your team already uses."
section: "Guide"
order: 90
status: planned
icon: "users"
updated: 2026-12-14
---

> **Not yet in the public app.** This module is sequenced after Chat, Projects & Tasks, Files and Ask Gati AI. The page describes the intended shape; the roadmap can change.

Gati CRM is meant for a small team that already sells from a spreadsheet, an inbox and a calendar. It adds the pipeline and the customer records, then stops: the email thread, the meeting, the file and the task are the ones the suite holds, opened from the deal.

The intended order is Chat, Projects & Tasks and Files, then Email, then Calendar, then CRM, because CRM's timeline is assembled from those modules.

## Companies and contacts

A company carries a name, domain, description, industry and keyword tags, lifecycle, status, owner and optionally a parent company. A contact carries labelled emails and phones with one primary of each, plus title, company, lifecycle, preferred contact method, time zone, social links and owner.

Domain matching is the connective tissue. A new contact's email domain suggests the company, an inbound thread from an unknown address resolves to the right account, and an existing primary email raises a duplicate warning instead of creating a second contact.

Custom fields are intended in twelve types, capped at 100 per record type. A hidden field is hidden in the interface, not enforced per role.

## Deals and pipelines

A deal belongs to one pipeline and sits in one ordered stage. It carries an amount and currency, a probability from its stage, an expected close date, an owner, a company, contacts, a source, and — once closed — a reason and a closed date.

Multiple pipelines are supported, with exactly one default per workspace. A stage is typed open, won or lost, and can set a "days before a deal goes quiet" warning. Deals are worked in board, table and list views.

Closing asks for a reason before recording the outcome, and reopening clears the closed date. Stage history is kept, which makes time-in-stage and stage velocity reportable without a second audit log.

## Lists, import and export

A list is a saved set of companies, contacts or deals. Static lists take members by hand; smart lists store filter criteria and re-evaluate. Lists are private or workspace-shared, and drive sequences and workflows. Bulk actions run on the selection: reassign, relabel, add a task, export.

CSV import maps columns to fields, previews duplicates against existing primary emails and domains, and shows conflicts before writing. Export writes the filtered set.

## One timeline per record

A deal's timeline is the reason the module exists: email on the linked thread, meetings from [Calendar](/docs/guide/calendar/), files, tasks from Projects & Tasks, stage and field changes, and logged calls and notes, in one feed.

The email half comes from [Email](/docs/guide/email/) rather than a second mail engine: the same conversation, matched to the contact by address and to the company by domain, with unmatched threads held for linking. Logging an outcome, advancing a stage and setting the next task is meant to be one pass — the draft target is under fifteen seconds without a reload. Automated changes name the workflow behind them and link to the run.

## Reports

Six pre-built reports are intended: sales performance, lead conversion funnel, pipeline health, team activity, revenue forecast, and win/loss analysis. Each is a table of records with date, team, pipeline and owner filters, CSV export, and drill-through to its rows. Six dashboards show totals and trends.

The forecast uses stage probability, and coverage compares open value against a target. There is no custom report builder in the first release.

## Workflow builder

A workflow is a trigger, optional conditions, and ordered actions. Triggers cover record created, field or stage changed, a date offset, no activity for N days, inbound email, a manual run and a schedule. Conditions reuse the filter vocabulary from lists. Actions create tasks, update fields, change stage or owner, edit list membership, send a template, notify someone, and control flow with delays, branches and exits.

Guardrails are part of the design: a workflow runs with its owner's access, cannot reveal records that owner cannot see, cannot trigger itself more than three times per record per day, and cancels waiting steps when paused. A workspace holds twenty active workflows, and run history shows the path taken and errors in plain language.

## Roles and sharing

Six default roles are intended — Owner, Admin, Sales Manager, Account Executive, SDR, Viewer — plus up to twenty custom roles cloned from a default and tuned by grouped permissions. A role change takes effect immediately. Sharing grants access to specific records or lists without a second role.

## Closed-won handoff

Marking a deal won offers to create onboarding tasks and a project in Projects & Tasks, carrying the company, contacts and agreed next steps across. Delivery then starts from the deal instead of a fresh spreadsheet.

## What this page does not promise

Quotes, catalogues and line items, marketing automation, lead scoring, a custom report builder, PDF export, and scheduled report delivery are outside the first release. Booking links on CRM meetings follow the calendar module's schedule.
