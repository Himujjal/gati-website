---
title: "Chat"
description: "Channels, DMs, quoted replies, reactions, pins, attachments, read state, task creation from a message, and how sending behaves offline."
section: "Guide"
order: 20
icon: "message-square"
updated: 2026-12-14
---

Chat lives inside the workspace, not beside it. Every channel and direct message partitions the local mirror, so opening a conversation is a local read: messages, members and read state are already on disk, and the newest page arrives over the sync tail. A message you send appears before the server answers.

## Channels and DMs

A channel is `public` or `private` by visibility. Every workspace is seeded with `#general`, a public default channel that cannot be deleted or archived and that every member joins automatically. You can create more; **Browse channels** lists the public ones you have not joined. A private channel stays invisible until a channel admin adds you. Channel paths accept the id or the workspace-unique slug in the same position, so a link works either way.

Access is membership, never rank: every read, write, history page and scan requires an active channel membership, and a workspace admin or owner gets no bypass. When you are removed, that channel's messages are purged from your mirror and the next send is refused rather than queued.

Direct messages are channels with `kind: "dm"`, partitioned separately. There are three shapes: a one-to-one DM, a group DM, and a self-DM for notes to self. Opening a DM with someone you already talk to reuses the existing conversation instead of creating a second one, and a workspace admin can upgrade a group DM to a named channel without losing history. Blocking a user closes your 1:1 DM with them and collapses their messages in shared channels behind a "show message" control.

Channel admins moderate: they archive a channel into read-only mode (history readable, every write refused) and add or remove members. Renaming and deleting a channel are workspace-admin actions. A live channel keeps at least one admin, so removing or demoting the last one is refused with `409 last_admin`.

## Message actions

| Action | Behaviour |
| --- | --- |
| Reply | Quotes the message inline above your own, keeping the original visible |
| React | Emoji bar, plus the full picker with recents |
| Pin | Adds it to the channel's pinned list |
| Star | Private bookmark for you only |
| Forward | Sends a copy to one or more channels or DMs |
| Edit | Author only; the edited marker is visible to everyone |
| Delete | Author or channel admin; leaves a tombstone, not a gap |
| Copy link | Permalink that opens the message in its channel |
| Read by | Per-message list of who has read it and who has not |
| Create task | Turns the message into a task, described below |
| Select | Enters multi-select for bulk star, forward and delete |

## Replies, not threads

A reply is a quoted reply: the answered message renders as a quote inside the reply, in the same timeline. Gati Chat has no separate thread panel in this build — following a discussion means reading the channel. Threading is on the roadmap, and the reply relation already exists in the data model.

## Reactions and pins

Reactions are per message, per user, per emoji, with grouped counts and your own marked. Pins are channel-wide: the header shows a banner with a position such as `1/2`, and you can cycle the pins or dismiss the banner without unpinning anything. Pinning and unpinning also post a system line, so the change is visible in context.

Channel-wide system events — creation, rename, archive, member joins and leaves, role changes, pins, DM upgrades — render as centred system lines, and they never advance the unread counter.

## Attachments and voice notes

A message carries up to five attachments, each capped at 5 MiB. The attachment lane accepts JPEG, PNG, WebP, PDF and the audio types used for voice notes; a photo larger than the cap is re-encoded down to it before upload, and HEIC from an iPhone is converted so every platform can preview it. Picking is durable: the upload survives a reload and resumes where it stopped, and the message is only written once the bytes have a confirmed reference.

The channel's media gallery collects everything posted, filtered by **All**, **Images**, **Files**, **Audio** and **Links**.

> **Note.** A chat attachment is not a Files entry. It lives on the message row in the media ledger and its access rule is channel membership: the drive's folder tree and named grants do not apply, and there is no "save to Files" action in this build. The permission boundary is the conversation.

## Read state and notifications

Read state is a per-user sequence number per conversation: the unread count is the channel's last message sequence minus your read sequence, so a badge is arithmetic over mirrored rows, not a request. Opening a channel advances your read state, the first unread message is marked with a divider, and a one-to-one DM shows the other side's `Seen` position. The **Read by** sheet on any message splits readers into read and not read, with timestamps.

Notifications are per conversation, with four levels:

| Level | Behaviour |
| --- | --- |
| Default | Follows your workspace notification preferences |
| All | Every new message here |
| Mentions | Only when you are @mentioned (channels; not offered for DMs) |
| Muted | No push and no badge for this conversation |

Muting can also be time-boxed, and the mute expires on its own.

> **Note.** Custom statuses and Do Not Disturb schedules are not implemented. Presence has three values — `online`, `away`, `offline` — and notification preferences are per category (DMs, mentions, channels, projects, files), with no scheduled quiet period. The chat parity tracker lists custom statuses as backlog.

## Creating a task from a message

**Create task** on any message opens the quick task sheet with the fields prefilled. The first line of the message becomes the title, trimmed to 80 characters on a word boundary, and the description keeps the body plus a source line:

```text
Invoice is drafted — sending once pricing review is done

---
From #launch · Maya (2026-12-16)
```

A direct message uses `Direct message with Maya (2026-12-16)` instead of the channel line. Pick the project; the task lands in that project's first status and the server assigns its key. The message itself is untouched.

## Sending while offline

Sending is optimistic. The row is written to the local mirror first, so it appears immediately and survives a reload; the outbox delivers it when the connection returns. A queued message shows a pending indicator, a delivered one clears it, and a failed send keeps your draft to retry.

Two cases are refused locally instead of queued: a channel you have been removed from, and a channel whose creation has not been acknowledged yet — text typed there waits for the acknowledgement, then goes out. Edits, deletes, reactions and read-state advances queue the same way.

Search is local too: the palette searches channels and messages across the workspace from the mirror, and only asks the server for message hits that fall outside the mirrored page.
