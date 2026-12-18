---
title: "Files & docs"
description: "Folders, uploads, native Docs and Sheets, the permission model, upload limits, the trash, and published links in Gati Files."
section: "Guide"
order: 40
icon: "folder"
updated: 2026-12-14
---

Gati Files is one tree of folders, uploads, documents and sheets. An attachment on a [Chat](/docs/guide/chat/) message or a project task belongs to that message or task; everything here lives in the drive. Reads come from the local mirror, so opening a folder is not a request.

> **Note.** The build you can run today is a single workspace-wide tree with root folders. There are no spaces, no version history and no expiring links yet. Each is called out where it would sit, so the gap is visible rather than implied.

## The tree

Four kinds of row: `folder`, `doc`, `sheet`, `upload`. A workspace is seeded with one root folder named `My Files`, and that name is first-run data only: it is an ordinary folder you can rename, nest under, trash or delete. A root is the only row with no parent — documents, sheets and uploads always have a folder parent, and moving something to the top level is refused. Depth is capped at 100 levels counting the root as level one, names at 255 characters, descriptions at 1,000.

## One row, one body

The container contract keeps a large document from slowing the folder you open. `fileEntries` holds the tree: id, parent, kind, name, and one opaque `storageRef` for an upload. `fileContents` holds the body, one row per document or sheet, keyed by the entry id — an autosave must not bump the entry's revision, and a save must not broadcast the whole document into every member's folder view.

`format` is immutable: a new doc is `lekha-v1` rich HTML, and legacy `md-v1` Markdown still opens and is converted; a new sheet is `sheet-v2`, a workbook envelope of tabs, rows, columns and formats, while `sheet-v1` grids open read-only.

## Writing in a doc

The editor seeds its draft once when you open the entry, then ignores the mirror, so a co-worker's save cannot rewrite text under your cursor. Autosave fires after 1.5 s idle, at most 30 s into a continuous edit, and on back, unmount or blur; the header shows `Edited`, `Saving…` or `Saved` for this device's own write. Two devices editing one body is whole-body last-writer-wins: no merge, no prompt, no co-editing presence.

> **Note.** There is no version history. A save replaces the head body, and the 1.5 s autosave is deliberately not a version.

## Who can open what

The baseline is the workspace: with no restriction on the path, every active member is an **editor**. A folder or file set to **Restricted** replaces that inherited audience with its own — owners plus the people granted on it, and any grant on a descendant below the line. Grants above the line stop there.

| Role | Reads | Writes | Manages sharing |
| --- | --- | --- | --- |
| Owner (creator of the entry or an ancestor) | Yes, including restricted descendants | Yes | Yes |
| Editor, direct grant on a restricted branch | Yes | Yes | Yes |
| Editor, inherited or workspace baseline | Yes | Yes | No |
| Viewer, direct grant | Yes | No — `409 read_only` | No |

There is no `commenter` role. Named shares are limited to workspace members. A grant cannot lower the baseline, so a viewer grant only means something inside a restricted subtree — the dialog says as much: **Restricted** gives a narrower role, **Workspace** or **Inherited** means everyone can edit. Management is narrower still: only an owner, or an editor granted directly on that item, can add, remove or switch the access mode, and an inherited editor gets `403 not_editor`.

A creator owns their entries and sees everything beneath them, including a restricted descendant. The workspace owner is protected owner of every root folder's subtree, so they can read a restricted root; other admins get no bypass. The sidebar's **Private** section creates `My Drafts`, a restricted root you own — a private space here means a restricted root with one owner. The seeded `My Files` root is not private; it is the shared team drive.

One resolver gates entry and body reads, publications, upload tickets, media downloads and the AI file tools. Revoking a grant purges the revoked member's local copy, but cannot recall bytes already downloaded.

## Uploads

| Limit | Value |
| --- | --- |
| Drive file ceiling | 5 GiB |
| Single-request upload | At or below 5 MiB; above that, resumable multipart |
| Web staging budget | 256 MiB; larger files upload from the file handle, uncopied |
| Parts | 5 MiB minimum, 8 MiB proposed, at most 10,000 |
| Chat or task attachment | 5 MiB, allowlisted types, 5 per message or task |
| Attachment pick ceiling | 25 MiB for a JPEG, PNG, WebP, HEIC or HEIF image, re-encoded to 5 MiB |
| Doc body | 256 KiB |
| Sheet | 10,000 cells, 1,000 rows, 200 columns; 1,000 columns across 50 tabs in `sheet-v2`; 32 KiB per cell |
| Trash retention | 30 days |

The drive accepts anything except content that would execute if served inline: HTML, SVG, JavaScript and XML are refused.

Bytes never pass through the app API: the API mints a ticket, the client uploads to object storage, then asks the API to finish, and the server verifies every part and size before the file becomes visible. Photos above 8 MiB are re-encoded to a 2560 px longest edge at quality 0.82. An upload is three milestones, not one — bytes committed, reference published, entry accepted — so the queue says "Uploaded — adding to Files" before "Added to Files".

## When the connection drops

Uploads are durable jobs. A job carries the ticket, one bit per confirmed part and a byte count, so a reload projects the right percentage with nothing moved and resumes at the next missing part; parts retry three times, then the job backs off from one second to a minute.

On web, a file at or below 256 MiB is copied into app storage first and resumes by itself. A larger one uploads live from the file handle with nothing copied; if the tab closes, the row parks as **Waiting for the file** at its confirmed percentage until you reselect it — not a failure, and never discarded automatically. On iOS and Android bytes are always staged for the OS transfer lane, which continues while JavaScript is suspended; force-quitting cancels it, and the server's part list is the recovery path.

## The trash

Deleting moves a row to trash, which hides it and its descendants by ancestor walk. Restoring refuses while an ancestor is still trashed. **Empty trash** permanently deletes what you are allowed to delete and reports what it skipped; a scheduled sweep permanently deletes anything left in trash after 30 days.

## Published links

A doc or sheet can be published as a snapshot at a stable `/p/:token` URL. Editing the source does not update that page; publishing again reuses the token so the link stays valid, and rotating it kills the old URL immediately. Trash, permanent delete and unpublish take the page offline; restoring never republishes. The page serves only the approved body or grid, `noindex` and `no-store`.

> **Note.** Published links never expire and cannot be password-protected. Live anonymous links, expiry dates and passwords are deferred, not shipped.

Spaces with their own membership, a commenter role, version history, expiring links, anonymous folder links, Slides and external guests are likewise absent. Where a marketing page describes them, it describes direction, not the app you can open today.

## Next steps

[Search](/docs/guide/search/) covers how filenames and document bodies are found, and [Ask Gati AI](/docs/guide/ask-gati-ai/) covers the file tools and what they can reach.
