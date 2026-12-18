---
title: "Connect an MCP client"
description: "Create an API key or authorize over OAuth in Gati, then set up Claude Code, Claude, Cursor, VS Code, Antigravity, or a generic HTTP client."
section: "MCP"
order: 20
icon: "plug"
updated: 2026-12-14
---

This page takes you from no credential to a working tool call. Do it in two steps: get a credential from Gati, then paste the endpoint (and the credential) into your client.

- Endpoint: `https://api.usegati.com/mcp`
- Transport: Streamable HTTP
- Credential: an OAuth 2.1 grant, or a workspace-scoped API key

## Step 1: get a credential in Gati

Open **Settings → Integrations → MCP Server**. The screen has three parts: the connect card with the endpoint and per-client snippets, the API keys list, and the workspace write-safety control.

### Option A: OAuth 2.1 (recommended)

You do not create anything up front. Add the endpoint to your client and approve the request in the browser when the client asks. Gati handles registration and consent:

1. The client `POST`s to the endpoint without a token and receives `401` with a `WWW-Authenticate: Bearer` challenge pointing at `https://api.usegati.com/.well-known/oauth-protected-resource/mcp`.
2. The client reads the protected-resource metadata, then the authorization-server metadata at `https://api.usegati.com/.well-known/oauth-authorization-server`.
3. The client registers itself at `https://api.usegati.com/oauth/register` (dynamic client registration; at most 16 redirect URIs, `token_endpoint_auth_method` of `none` or `client_secret_post`).
4. The client opens `https://api.usegati.com/oauth/authorize` with PKCE `S256`, and Gati redirects to the consent screen at `https://app.usegati.com/mcp/authorize`.
5. On the consent screen you choose the workspace to bind and the scopes to approve, then confirm. Denying sends `access_denied` back to the client.
6. The client exchanges the code at `https://api.usegati.com/oauth/token` and receives an access token (one hour) plus a rotating refresh token (30 days).

The resulting grant appears under **Connected OAuth Apps** in Settings, where you can revoke it. Revocation is per client.

> **Note.** Consent requests expire after 10 minutes and authorization codes after 60 seconds. If you leave the consent screen open too long, start the connection again from the client.

### Option B: API key

In **Settings → Integrations → MCP Server**, open the API keys section and create a key:

| Field | What to choose |
| --- | --- |
| Name | Something you will recognise later, such as `ci-release-bot`. Up to 100 characters. |
| Workspace | One workspace to bind the key to, or all workspaces the account belongs to. |
| Scope preset | **Read-only**, **Read & Write**, or **Custom** (pick scopes individually). |
| Expiry | 30 days, 90 days, 1 year, or no expiry. |

The secret is shown once, immediately after creation, and can be copied from the connect card. Gati stores only a hash of it and displays the first characters plus `...` in the list from then on. Keys are prefixed `gati_mcp_`.

> **Note.** A key with no expiry lives until you revoke it. Prefer an expiry for anything that runs unattended, and revoke keys you no longer use — a revoked key fails on the next request.

The API key section also lists `lastUsedAt`, so you can spot a key that is no longer in use.

## Step 2: configure your client

The snippets below are the same ones the connect card generates. Replace `<YOUR_GATI_MCP_API_KEY>` with the secret you copied; the card substitutes the real value automatically while the freshly created key is on screen.

### Claude Code

OAuth:

```bash
claude mcp add --transport http gati https://api.usegati.com/mcp
```

Run that, then run `/mcp` inside Claude Code to sign in with Gati OAuth.

API key:

```bash
claude mcp add --transport http gati https://api.usegati.com/mcp --header "Authorization: Bearer <YOUR_GATI_MCP_API_KEY>"
```

### Claude (web and desktop connector)

OAuth — in Claude, go to **Settings → Connectors → Add custom connector** and paste:

```text
https://api.usegati.com/mcp
```

API key — for local or headless connector configs that carry headers, add this Streamable HTTP server entry:

```json
{
  "mcpServers": {
    "gati": {
      "type": "http",
      "url": "https://api.usegati.com/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_GATI_MCP_API_KEY>"
      }
    }
  }
}
```

### Cursor and VS Code

Add this to `.cursor/mcp.json` or your editor's MCP configuration.

OAuth — discovery opens Gati sign-in automatically:

```json
{
  "mcpServers": {
    "gati": {
      "url": "https://api.usegati.com/mcp"
    }
  }
}
```

API key:

```json
{
  "mcpServers": {
    "gati": {
      "url": "https://api.usegati.com/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_GATI_MCP_API_KEY>"
      }
    }
  }
}
```

### Antigravity

Add Gati to your Antigravity MCP servers config.

OAuth:

```json
{
  "mcpServers": {
    "gati": {
      "url": "https://api.usegati.com/mcp"
    }
  }
}
```

API key:

```json
{
  "mcpServers": {
    "gati": {
      "url": "https://api.usegati.com/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_GATI_MCP_API_KEY>"
      }
    }
  }
}
```

### Generic HTTP client

Use Streamable HTTP (`POST`) with OAuth 2.1 and PKCE discovery via `WWW-Authenticate`:

```json
{
  "transport": "streamable-http",
  "url": "https://api.usegati.com/mcp",
  "auth": "oauth2.1-pkce"
}
```

With an API key, send JSON-RPC `POST` requests with a bearer header:

```json
{
  "transport": "streamable-http",
  "url": "https://api.usegati.com/mcp",
  "headers": {
    "Authorization": "Bearer <YOUR_GATI_MCP_API_KEY>"
  }
}
```

## Step 3: smoke test

`gati_whoami` needs no scope beyond a valid credential, so it is the right first call. It returns the authenticated user, the credential kind, the granted scopes, the workspace binding (if any), the effective write policy, and the workspaces this credential can reach.

```bash
export GATI_MCP_API_KEY="gati_mcp_..."

curl -s https://api.usegati.com/mcp \
  -H "Authorization: Bearer $GATI_MCP_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": { "name": "gati_whoami", "arguments": {} }
  }'
```

Then confirm that the tools you expect are visible:

```bash
curl -s https://api.usegati.com/mcp \
  -H "Authorization: Bearer $GATI_MCP_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}'
```

Tool results arrive as `result.content[0].text` containing JSON. A failed tool returns `isError: true` with a plain-text message in the same `content` array.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `401` with `WWW-Authenticate` on every call | No bearer token, or the token is not one Gati issued. For OAuth, let the client re-run discovery; for a key, check the `Authorization: Bearer gati_mcp_...` header is present and complete. |
| `401` "Invalid or expired API key" | The key was revoked or passed its expiry. Create a new key in Settings → Integrations → MCP Server. |
| `401` "Access token audience does not match this MCP endpoint" | An OAuth access token issued for a different resource. Remove and re-add the server in the client so it requests `https://api.usegati.com/mcp`. |
| `401` "Tenant membership is no longer active" | The credential is bound to a workspace you have since left or been removed from. Revoke the credential and create a new one. |
| `403` "MCP access is disabled for this workspace" | The workspace write policy is `disabled`, which blocks the whole endpoint for that workspace. See [Write policy](/docs/mcp/write-policy/). |
| `403` "Write operations are disabled by this workspace's MCP policy" | The workspace is `read_only`. Reads still work; writes do not. |
| A tool you expect is missing from `tools/list` | The credential lacks that tool's scope — an unscoped tool is not registered at all, so it does not appear. Check the scopes on the key, or approve more scopes for the OAuth grant. See [Scopes](/docs/mcp/scopes/). |
| Calling a tool that is missing returns "tool not found" | Same cause as above: the tool was never registered for this credential. Adding the scope and reconnecting fixes it. |
| "Multiple workspaces available; pass workspaceId (use workspaces_list first)" | The credential is not bound to one workspace and the account belongs to several. Call `workspaces_list`, then pass `workspaceId` on every subsequent tool. |
| "Token is bound to a different workspace" | You passed a `workspaceId` but the credential is scoped to another one. Drop the argument, or use a credential bound to the workspace you want. |
| `429` with `Retry-After` | Rate limit. The endpoint allows 240 requests per minute per credential. Back off for the number of seconds in the header. |
| `413` | The request body exceeded 12 MiB. Move binary payloads to `files_upload_begin` + `files_upload_complete` instead of inlining them. |

> **Note.** A tool call that runs longer than 20 seconds is aborted with "Tool execution timed out". Use the list tools with a smaller `limit` rather than trying to page through large workspaces in one call.

## Multiple workspaces

Decide up front which workspace the agent should see:

- **Bind the credential.** An API key created against one workspace, or an OAuth grant where you picked a workspace on the consent screen, can only ever act there. This is the safest setup and removes the need to pass `workspaceId`.
- **Leave it unbound.** The credential can reach every workspace the user belongs to. If there is exactly one, tools default to it. If there are several, every tool that takes a `workspaceId` requires one.

When in doubt, bind. It turns a whole class of "the agent edited the wrong workspace" mistakes into a hard error.

## Next steps

Understand what the credential is allowed to do: [Scopes](/docs/mcp/scopes/).
