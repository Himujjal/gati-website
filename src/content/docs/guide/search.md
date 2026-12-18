---
title: "Search"
description: "How Gati search covers projects, tasks, files, docs and chat: what is indexed, what permissions filter, and where it stops today."
section: "Guide"
order: 50
icon: "search"
updated: 2026-12-14
---

One search box covers the workspace. Press `Cmd+K` or `Ctrl+K` on web or a roomy tablet to open the palette; on a phone it is the `/search` route. Search is the first action in the desktop rail, and a document opened from a result is a real route, so the URL you land on is shareable.

## What is covered

| Module | Indexed | Result opens |
| --- | --- | --- |
| Files | Folder and file names, an allowlist of metadata, and the extracted text of native Docs and Sheets | `/files/file/:id` for a file, doc or sheet; `/files/folders/:id` for a folder |
| Chat | Channel names, and message bodies in channels you belong to | The channel, for a message |
| Projects | Project names, task titles and descriptions, milestone titles | The project or the task |
| People | Workspace member names | The member directory |

Uploaded file bodies are not indexed: a PDF, an Office document or an image contributes its name and metadata, not its contents. There is no OCR, no embedding and no vector search, and AI thread history is not part of the corpus.

Files and Chat are two different stories. Every file row and body is mirrored locally, so the file lane can answer from the device alone. Chat message history is unbounded, so only a bounded slice is mirrored per channel and the server fills the rest — which is why a chat result can appear that this device has never stored.

## Two lanes, one answer

Search is hybrid. A local SQLite index over the synced mirror answers first, and an authenticated server query runs alongside it as a supplement. Local hits paint without waiting for the network; the server can add hits but never blocks or clears a local one.

The local lane is a full-text index with a `LIKE` fallback for queries the index cannot tokenize. Both lanes normalize text the same way — accents folded, lowercased, whitespace collapsed, at most eight terms — and apply one ranking order: an exact full-query title first, then name matches over metadata over body text, then first-term quality, then title length, then id. One row is one result even when its name and several passages match.

Neither lane runs before the workspace has finished its first bootstrap. Until then search reports no results rather than misleading ones.

## What the server adds

The remote lane dispatches only when the device is online, the query is at least two characters long, and the open scope is verified for the current account and workspace. Results are accepted only against the exact rows they were validated for: if the local row moved, the server hit is dropped instead of shown stale.

In steady state the palette issues exactly one request per paused query — chat messages — because every other table answers completely from the mirror. A file-name query on a healthy device sends no Files request at all. The framework caches an exact query for 15 s, so backspacing and retyping costs no extra request, and a live change to the mirror re-reconciles locally rather than re-fetching.

When a server result describes a message this device has not stored, it still opens: the row is built from the channel id in the response, and clicking it navigates to that channel.

## Permissions

Search never widens what you can open. Authorization is applied inside the server query, before a candidate counts toward the limit, so a row you cannot read contributes nothing — not even a count.

| Module | Filter |
| --- | --- |
| Files | The same resolver as the drive: workspace baseline, restricted subtrees, named grants, and trash ancestry. A hit with unknown ancestry is dropped rather than assumed visible |
| Chat | Active channel membership, with no workspace-owner or admin bypass. A message in a channel you have not joined is invisible |
| Projects | Personal projects are readable only by their creator; team projects by members, admins and owners. Binned rows are excluded |

The live behaviour is covered by browser runs: a restricted file that is granted becomes findable and disappears again on revoke, a trashed file returns nothing, an invitee cannot find another member's personal task, and a deleted message drops out immediately.

A local filter can also exclude rows the app cannot show, but that is presentation, not the security boundary; the server predicate is.

## Limits

| Thing | Value |
| --- | --- |
| Files results shown | 30 after ranking |
| Page size | 50 per local query; 20 per server page, clamped to 1–50 |
| Local filtered scan | At most 500 candidate targets per query |
| Server candidates | At most 5,000 per query, read in pages of 500 |
| Server lane dispatch | Online, verified scope, query of 2 characters or more |
| Exact-query cache | 15 s |
| Snippet length | 160 characters around the first match |
| Indexed terms | 8 per query, deduplicated |

The Files lane skips its server request while the local mirror is complete and healthy. It falls back when the index is off or disabled, a local query fails, document bodies become partial, or 450 or more entries are ineligible for the local scan — the point at which the 500-target ceiling could crowd out a hit you can actually open.

## Offline

Local results are the offline answer. A workspace-wide query reports its coverage as partial while offline, because chat history is only partly mirrored; a query scoped to files reports complete coverage and answers normally. A message that exists only on the server simply disappears until you reconnect.

The palette is careful about empty states. "No matches" appears only when the local lane finished and the server lane reported ready. If the server request failed, you see "No matches on this device" plus "Server search is unavailable right now", or a quieter "Server results unavailable" beside local hits. A degraded lane is never rendered as an authoritative empty result.

## Where search stops today

- No Calendar, Email or CRM results; those modules are not in the public app.
- No search inside uploaded files, no OCR, no embeddings, no vector or semantic search.
- No search over AI conversation history.
- No search-specific commands: you cannot rename, move or delete from a result row.
- Exact heading or cell jumps are not implemented. A content hit opens the owning editor at the top, not at the matched passage.
- Native full-text indexing is not device-proven. The browser run is; iOS and Android FTS5 need a native rebuild and are recorded as unverified.
- Server results are not a snapshot: a write that lands between two pages can move a row's rank key, so a hit can be skipped while duplicates are guarded.

## Next steps

[Files & docs](/docs/guide/files-and-docs/) explains the resolver behind the file filter, and [Ask Gati AI](/docs/guide/ask-gati-ai/) covers an agent that retrieves with its own bounded tools rather than this index.
