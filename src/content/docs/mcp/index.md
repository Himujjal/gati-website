---
title: "MCP server"
description: "Connect Claude Code, Claude, Cursor, VS Code, Antigravity, or any MCP client to your Gati workspaces over OAuth 2.1 or an API key."
section: "MCP"
order: 10
icon: "plug"
updated: 2026-12-14
---

The Gati MCP server is a [Model Context Protocol](https://modelcontextprotocol.io) server that exposes your workspaces to AI clients. An MCP-aware client — Claude Code, Claude on the web or desktop, Cursor, VS Code, Antigravity, or anything else that speaks Streamable HTTP — connects to one URL and receives a set of tools for reading and changing projects, tasks, chat, and drive files.

The server is part of the Gati product, not a separate service. Every call runs as a real Gati user with real workspace membership: the agent sees what that user can see, and nothing more.

## Endpoint

```text
https://api.usegati.com/mcp
```

| Property | Value |
| --- | --- |
| Transport | Streamable HTTP (`POST` with JSON-RPC 2.0 bodies) |
| Mode | Stateless — no `Mcp-Session-Id`, no SSE stream, JSON responses |
| Authorization server | `https://api.usegati.com` |
| Protected-resource metadata | `https://api.usegati.com/.well-known/oauth-protected-resource/mcp` |
| Authorization-server metadata | `https://api.usegati.com/.well-known/oauth-authorization-server` |
| Consent screen | `https://app.usegati.com/mcp/authorize` |
| Request body limit | 12 MiB |

`GET` on the endpoint is not a stream. A browser request that accepts HTML is redirected to the MCP settings screen in the app; everything else gets `405` with `Allow: POST, OPTIONS`. `DELETE` returns `405` as well, because there is no session to delete.

## What an agent can do

The server ships 27 tools across six areas. Each tool carries the scope it needs, so the same endpoint serves a read-only research agent and a fully enabled automation without any server-side branching.

| Area | Tools | Typical use |
| --- | --- | --- |
| Workspace | 3 | Identify the credential, list workspaces and members |
| Search | 1 | One query across projects, files, and chat |
| Projects and tasks | 7 | Read boards, create and update tasks |
| Chat | 3 | Read channels and messages, post a message |
| Files | 7 | Browse the drive, read docs and sheets, create and edit them |
| Downloads and uploads | 6 | Move binary files in and out |

The full parameter reference is in [Tools](/docs/mcp/tools/).

## Credentials

There are two kinds of credential, and both resolve to the same thing: a Gati user, a set of scopes, and an optional workspace binding.

**OAuth 2.1 grant.** The client registers itself dynamically, sends you to a consent screen in Gati, and receives an access token after you approve. The access token lasts one hour and is refreshed with a rotating refresh token. The grant is revocable at any time from Settings → Integrations → MCP Server, and it is per client, so revoking Cursor does not disturb Claude Code. This is the right choice for interactive clients, which is nearly all of them.

**Workspace-scoped API key.** You create it in Settings → Integrations → MCP Server, choose scopes, an expiry, and optionally a single workspace, and copy the secret once — Gati stores only a hash. Keys are prefixed `gati_mcp_`. Use a key for headless clients, CI jobs, servers, and any host where an OAuth browser round-trip is not possible.

> **Note.** A key bound to a workspace cannot be used against another workspace, even if the user belongs to both. The server rejects the mismatch rather than silently retargeting the call.

Both credential kinds carry [scopes](/docs/mcp/scopes/), and both are subject to the workspace [write policy](/docs/mcp/write-policy/). Every tool call is recorded in the [audit log](/docs/mcp/security-and-audit/).

## What the endpoint reports about itself

`GET https://api.usegati.com/mcp/meta` is public and needs no credential. It returns the server name and version, the canonical MCP URL, the issuer, the protected-resource metadata URL, the default write policy, the scope catalog, and the tool catalog with each tool's group, mode, and required scopes. Clients and setup screens read it so they never have to hard-code a URL or a scope list.

```bash
curl -s https://api.usegati.com/mcp/meta
```

## Section contents

| Page | Covers |
| --- | --- |
| [Connect an MCP client](/docs/mcp/connect/) | Create a key or authorize over OAuth, then per-client setup and a smoke test |
| [Scopes](/docs/mcp/scopes/) | Every scope, the two presets, and how scope checks combine with permissions |
| [Tools](/docs/mcp/tools/) | All 27 tools with parameters, defaults, bounds, and example calls |
| [Write policy](/docs/mcp/write-policy/) | The three modes and how read-only affects each write tool |
| [Security and audit](/docs/mcp/security-and-audit/) | Tokens, expiry, revocation, what the audit log records, limits |

## Next steps

Create a credential and connect a client: [Connect an MCP client](/docs/mcp/connect/).
