---
title: "Projects & tasks"
description: "One task model shown as a status board or a 5-level tree list, with per-project workflows, five priority ranks, milestones, blockers and attachments."
section: "Guide"
order: 30
icon: "check-square"
updated: 2026-12-14
---

A project holds one task model and renders it two ways: a status board and a nested list. The row is the same in both — status, priority, milestone, assignees, labels, blockers, comments, attachments — so a board change shows in the tree immediately and neither view owns data.

Everything reads from the local mirror: no fetch on open, and a drag writes locally before the server answers.

## The task row

| Field | Detail |
| --- | --- |
| Key | `PROJECTKEY-N`, assigned by the server at commit. Project keys are 2–4 uppercase letters or digits |
| Title, description | Plain text title; description supports rich text |
| Status | One of the project's statuses |
| Priority | One of the project's five ranks, or none |
| Milestone | At most one |
| Due date | Calendar date (`YYYY-MM-DD`) |
| Assignees | A list; more than one is allowed in a team project |
| Labels | Any of the project's labels |
| Blocked by | Other tasks in the same project |
| Parent | The parent task, or none |

A task is never hard-deleted by the act of deleting it. Deleting bins it and stamps a 30-day `purgeAfter`; see [Workspaces & roles](/docs/guide/workspaces-and-roles/) for the bin. Archiving is the other verb: an archived task stays alive but leaves the board and list by default, reachable through the **Archived** scope.

## Views

Every list surface is the same component with a fixed, non-editable project scope: **My tasks**, **All tasks**, **Created by me**, a single project, or a saved custom view. Your sort, grouping, filters, scope and text sit on top, remembered per view and per user. The fixed scope is applied first, so "assigned to me" cannot widen into "assigned to me or anyone".

- **Layout.** Toggle between board and list. The default follows the window: board on desktop, list on a phone.
- **Scope.** `open`, `all`, or `archived`.
- **Grouping.** Status, assignee, priority, milestone, project, or none.
- **Sorting.** Priority, due date, created, or updated, with the same tiebreak on every device.
- **Filters.** Project, assignee, priority, label, milestone, due-date preset, creator.

A saved custom view is a workspace-wide row holding one filter bundle; the server never interprets it, and filtering runs in the client over the mirrored tasks.

## The board

A board column is a status, ordered by the project's workflow. A status with no tasks still gets a column, so the board shows the whole workflow rather than the part in use.

- `completed` and `canceled` columns start folded; a column renders at most 50 cards, with a control for the rest.
- Swimlanes split the board by assignee, priority, milestone, or label.
- A card prints its parent key and title, its labels, completed-descendant progress, and a blocked marker. A blocker you cannot read is redacted rather than named.

Dragging a card between columns is one thing: a status change. Order inside a column is derived — priority, due date, creation, id as final tiebreak — so there is no reorder to store and two clients cannot disagree. A sub-task is an ordinary card in the column its own status names.

## The tree list

The list is the board's data as a collapsed tree. Rows nest up to five levels through `parentTaskId`, children follow their parent into whichever group it landed in, and a search match inside a collapsed branch reveals the branch. Each row has its own expand control, and the tree opens fully collapsed.

Two moves are refused before they are written: a parent that would exceed five levels answers `Tasks are limited to 5 levels`, and a parent that would enclose the task answers `A task cannot be nested under its own descendant`. Deleting a parent bins its whole branch in one write.

Completion cascades upward. When every descendant of a task is `completed`, the parent becomes `completed`; when a descendant reopens, a completed parent returns to the project's first `started` status rather than to `unstarted`. `canceled` does not count as done, so a canceled branch holds its parent open. The cascade is a project setting (`autoClose`, on by default): the client applies it optimistically, the server recomputes and wins by revision.

Project progress is `completed / (unstarted + started + completed)`. `backlog` and `canceled` are excluded from both sides, so parking work does not make a project look behind.

## Workflows

Each project owns its status list: *types* are fixed, *names* are yours to edit.

| Type | Meaning |
| --- | --- |
| `backlog` | Not scheduled yet |
| `unstarted` | Scheduled, not begun |
| `started` | In progress |
| `completed` | Done |
| `canceled` | Dropped on purpose |

Every project is seeded with three statuses — `Todo` (`unstarted`), `Ongoing` (`started`), `Done` (`completed`) — which can be renamed and reordered but not deleted. Any status you add is deletable.

## Priorities

Five fixed ranks per project, with editable names. Rank is fixed; only the label changes.

| Rank | Seeded name |
| --- | --- |
| 1 | Urgent |
| 2 | High |
| 3 | Medium |
| 4 | Low |
| 5 | No priority |

An unset priority sorts after every rank, so "No priority" reads as the end of the list.

## Milestones

A milestone is project-scoped: a name, a description, a start-to-due range, and one of four states — `planned`, `started`, `completed`, `canceled`.

Its rollup counts the tasks that point at it — membership is not inherited, so a child task without `milestoneId` does not count toward its parent's milestone — and archived tasks are excluded. Closing a milestone posts an activity entry and notifies the assignees of its tasks, but never closes a task. Deleting a milestone detaches its tasks.

## Blocking dependencies

`blockedBy` holds other tasks in the same project, and a blocked task shows a chip on its card and row so a delay is visible before a deadline slips. Two relations are refused: a task blocking itself, and a cycle — `A → B → A` answers `That would create a blocking cycle`. Because a blocker can be a task in a project you cannot read, a blocked card says something is blocking it without naming it.

## Assignment, comments and attachments

A team task takes any number of project members as assignees. A personal project takes exactly one — its owner — and a task moved in has foreign assignees stripped. See [Workspaces & roles](/docs/guide/workspaces-and-roles/).

Comments carry attachments and reactions, and `@mentions` are stored on the row so the Updates feed never re-parses comment text. Attachments use the same lane and limits as chat: five per task, 5 MiB each, JPEG, PNG, WebP, PDF and audio, surviving a reload.

## Also on the task row

Estimates (`XS`–`XL`), recurrence (daily, weekly, every two weeks, monthly), and — when a project enables triage — an intake state, SLA deadlines and automation rules. Projects also carry a dashboard, a lifecycle status and health indicator, and their own docs. These are fields and views over the same task row.
