---
title: "Ask Gati AI"
description: "The cross-suite agent: your own model key, one thread across modules, bounded tools, and approval before any write."
section: "Guide"
order: 60
icon: "sparkles"
updated: 2026-12-14
---

Ask Gati AI is one assistant for the whole workspace rather than one per module. It reads and writes through the same routes and the same permission checks you do, in a thread you can keep to yourself or share.

Threads live at `/ai`, the directory, and `/ai/:threadId`, the open thread. A conversation created offline is admitted locally first and synced when the server accepts it; a link to a thread you have no grant for falls back to the directory rather than opening.

## Which model answers

The provider endpoint belongs to whoever runs your instance, not to each user. It is one OpenAI-compatible base URL, and Gati sends `POST {base}/chat/completions` to it, so the endpoint must speak that shape.

Against that endpoint you add your own model in the model settings:

| Field | Meaning |
| --- | --- |
| Display name | What the thread shows in its model picker |
| Provider model ID | The model string the endpoint expects, e.g. `gpt-4o` |
| API key | Your credential, sent as the bearer token for your turns |

The shipped presets — GPT-4o, Claude Sonnet 4, Gemini 2.5 Pro — are model IDs, nothing more. Any of them works only if your instance's endpoint can serve that model over the chat-completions protocol. There is no per-user provider URL and no vendor-specific adapter, so "bring your own key" means your own key against the operator's endpoint.

A workspace admin decides whether personal models can be added at all. When they cannot, the settings screen says so instead of offering the form. Models marked **Workspace** are the operator's default and are configured with `AI_MODEL_ID` and `AI_API_KEY`; **Personal** models are yours.

A local model is a development shortcut, not a shipping feature: outside production, an instance can point at LM Studio on `http://127.0.0.1:1234/v1` when no base URL is set. Production refuses that path.

## Your key

Keys are stored encrypted, never displayed again, and never return in any row, socket frame or shared thread.

- Encryption is AES-256-GCM. The keyring is configured with `AI_CREDENTIAL_KEY`, a base64 32-byte secret; a missing or malformed key stops the AI host from booting rather than storing anything in the clear.
- Each ciphertext is bound to its row as associated data — tenant, actor, table, row and field — so a value copied to another row does not decrypt.
- Removing a personal model deletes its encrypted key immediately. That is the revoke path.
- Rotation is a keyring operation: keys carry ids, and a retired key stays decrypt-only until its rows are rewrapped or expire.

The whole agent is gated by `AI_ENABLE_PACKAGE`. Turned off, no model and no tool is registered and the routes answer as disabled.

## What one agent can do

Every tool is statically reviewed app code with a closed argument schema; there is no route discovery and no model-chosen schema. Identity always comes from your session, never from an argument.

| Area | Tools |
| --- | --- |
| Projects and tasks | List projects, list tasks, create a task, create a project, rename a project, update a task |
| Chat | List your channels, read recent messages in one channel, post a message |
| Members | List active members, so an assignee id is real rather than guessed |
| Files | List a folder, read a doc or sheet body, create a folder, create a doc, create a sheet, rename, update a body |
| Web | Search the public web — only if the operator configured a search key |

There is deliberately no upload tool: the model cannot produce bytes, so it cannot fabricate a file reference. Read pages are bounded — 20 projects or tasks, 30 messages, 50 directory entries — and a read that names a target you cannot reach is answered with an error and a nudge to look up a real one, not with a guess.

## The permission boundary

A tool call runs as you. Workspace membership is re-checked inside the same transaction that applies a write, not just when the model asks.

Files go through the drive's own resolver, so a restricted folder you cannot read stays unreadable — another member's `Private` root included, unless you are the workspace owner. Chat requires active channel membership with no admin bypass. Personal projects are readable only by their creator. A cross-workspace id is denied, not merely missing.

Reads return bounded, sanitized pages. A denial is a refusal, never a partial answer assembled from what was reachable.

> **Note.** Sharing a thread publishes its dialogue, not its data. Other viewers see your prompts and the final answers; raw tool results, the write plans and in-flight drafts stay with the submitter, and they never gain access to a source you could read but they cannot.

## When a tool call needs approval

Read tools run during the turn. Every write stops and becomes a proposal.

You get a **Proposed changes** card on your own turn, listing each change with its target and a short quote of the content involved. **Approve** applies the plan; **Reject** discards it. The card states that it applies as soon as you approve, with no second confirmation, and it counts down to an expiry.

| Rule | Behaviour |
| --- | --- |
| Who can decide | Only the member who submitted the turn. A shared thread's other viewers see the outcome, not the controls |
| What is approved | The exact frozen plan, bound to its hash and checked again at dispatch. Anything materially different is a new proposal |
| Approval lifetime | 7 days by default, capped by the run's deadline — 30 days from creation unless the operator changes it |
| Proposals per run | At most 16 |
| Outcomes | Approved, Applied, Rejected, Not applied, Expired, Cancelled |
| Repeats | A write that exactly repeats one already applied in the same run is not proposed again; it returns as already applied and the turn continues |

Dispatch is transactional and idempotent, so a retried proposal converges on the same row instead of creating a second one. A plan is applied step by step, and the card reports what happened rather than a single verdict for the batch.

## Limits worth knowing

- There are no Calendar, Email or CRM tools yet. The agent works across Projects, Chat and Files.
- Answers are prose. There is no citation UI and no deep link rendered per source, so a claim about a file or task is not clickable evidence — ask it for the id and open the item.
- There is no "summarize this thread" command. Thread history seeds at the 50 most recent turns and pages older ones on demand.
- Retention defaults to 90 days and is configurable per instance. Removing a member stops future reads, but cannot retract what a provider already received or what a device already cached.
- The provider endpoint is operator-owned, so switching vendors is an instance decision, not a user setting.

## Next steps

- [Files & docs](/docs/guide/files-and-docs/) for the resolver that bounds every file tool.
- [Search](/docs/guide/search/) for the palette the agent does not use.
- [MCP scopes](/docs/mcp/scopes/) for connecting an external client with the same permission model.
- [MCP write policy](/docs/mcp/write-policy/) for how an outside agent's writes are gated.
