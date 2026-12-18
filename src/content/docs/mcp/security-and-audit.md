---
title: "Security and audit"
description: "The Gati MCP trust model: token formats and expiry, workspace binding, per-item permissions, audit log fields, and request and attachment limits."
section: "MCP"
order: 60
icon: "lock"
updated: 2026-12-14
---

An MCP client is an AI agent acting with a real user's authority. This page describes exactly how far that authority reaches, what Gati keeps on disk about the credential, and what it records about each call.

## Trust model

Three rules define the model.

1. **Every call runs as a Gati user.** There is no service account, no shared bot identity, and no administrative bypass. The credential names a user, and the server resolves permissions for that user on every request.
2. **Nothing bypasses item permissions.** The MCP layer adds a scope check on top of the app's own authorization; it never replaces it. A project the user cannot open is invisible over MCP, a channel they have not joined cannot be read, a drive folder they can only view cannot be written into.
3. **The credential is not the only gate.** A credential also needs an active workspace membership, and writes additionally need the workspace [write policy](/docs/mcp/write-policy/) to allow them. Losing workspace membership invalidates the credential immediately, on the next request.

Removing a user from a workspace, revoking their key, or revoking the OAuth grant all take effect on the next call. There is no cached authorization to expire.

## Token formats

All tokens come from one generator and carry a prefix. Knowing the prefix tells you what a leaked string is.

| String | Prefix | Lifetime | Stored as |
| --- | --- | --- | --- |
| API key | `gati_mcp_` | Chosen at creation: 30 days, 90 days, 1 year, or no expiry | SHA-256 hash |
| OAuth access token | `gati_oat_` | 1 hour | SHA-256 hash |
| OAuth refresh token | `gati_ort_` | 30 days, rotated on every use | SHA-256 hash |
| OAuth client ID | `gati_cid_` | Permanent | Plain, public by design |
| OAuth client secret | `gati_csc_` | Permanent | SHA-256 hash |

The random part is 32 bytes encoded as base64url. The API key secret is returned exactly once, in the `201` response that creates it; after that the server can only show a display prefix — the first 14 characters followed by `...`. A lost key cannot be recovered, only revoked and replaced.

Scopes and the workspace binding are stored per credential. Both are re-read from storage on every request, so a revocation or a scope change does not depend on the client reconnecting.

## Expiry and revocation

**API keys.** Expiry is optional but takes whole days, between 1 and 3,650. A key with no expiry lives until it is revoked. Revoke with `DELETE https://api.usegati.com/mcp/keys/:id`, or from the key list in Settings → Integrations → MCP Server.

**OAuth grants.** An access token lasts one hour. Refreshing returns a new access token and a new refresh token, and the old refresh token stops working. Reusing an already-rotated refresh token is treated as theft: the whole grant is revoked and the client must start over. Authorization codes last 60 seconds and are single-use; a replayed code also revokes the grant. Consent requests expire after 10 minutes.

Revoke a grant with `DELETE https://api.usegati.com/mcp/grants/:id`, from **Connected OAuth Apps** in Settings, or by having the client call the RFC 7009 endpoint at `https://api.usegati.com/oauth/revoke`. Revoking a grant kills every access and refresh token issued under it, in every client process.

> **Note.** Revocation is per credential. Revoking one OAuth client leaves other clients and all API keys untouched, which is why per-client grants are preferable to sharing a key between tools.

## Workspace binding

An API key can be created against one workspace, and an OAuth grant can be bound to a workspace on the consent screen. When that is the case:

- The credential can only act in that workspace. Passing a different `workspaceId` is rejected with "Token is bound to a different workspace" rather than silently retargeted.
- `workspaces_list` and `gati_whoami` return only that workspace, so an agent cannot even discover the others.
- Membership is revalidated on every request. If the user leaves the workspace, requests fail with `401` and "Tenant membership is no longer active".

An unbound credential reaches every workspace the user belongs to and relies on the caller passing `workspaceId`. Binding is the safer default for anything that runs unattended.

## What the server never does

- It never returns another user's data because a scope allows it. Scopes gate features, not rows.
- It never returns a workspace ID it could not resolve for that user: "not found" and "access denied" are the same response, so IDs cannot be probed.
- It never stores a plaintext token. Only hashes are persisted.
- It never accepts a token in a query string; the only accepted form is `Authorization: Bearer`.
- It never keeps a session. The transport is stateless: no `Mcp-Session-Id`, nothing carried between requests.

## Audit log

Every `tools/call` writes one row, whatever the outcome. Read it with:

```bash
curl -s "https://api.usegati.com/mcp/audit?limit=50" \
  -H "Authorization: Bearer $GATI_SESSION_TOKEN"
```

`limit` defaults to 50 and is clamped to 200. An optional `tenantId` filters to one workspace. The same rows feed the **Activity logs** sheet in Settings → Integrations → MCP Server, and it is scoped to your own credentials. Like the other management routes, `/mcp/audit` takes the signed-in session token, not an MCP credential.

| Field | Meaning |
| --- | --- |
| `id` | Row ID |
| `userId` | The user the call ran as |
| `tenantId` | Workspace the credential is bound to, or `null` |
| `authKind` | `oauth` or `api_key` |
| `authId` | The grant ID or API key ID that was used |
| `clientName` | Key name or OAuth client name |
| `method` | Always `tools/call` |
| `toolName` | The tool that was called |
| `outcome` | `ok`, `denied`, or `error` |
| `errorCode` | Failure code, or `null` on success |
| `durationMs` | Wall-clock time for the call |
| `createdAt` | Timestamp |

Outcomes are classified as follows:

| Outcome | When |
| --- | --- |
| `ok` | The tool returned a result |
| `denied` | The caller was not allowed to do this: `forbidden`, `policy_blocked`, or a write refused by policy (`write_policy_blocked`) |
| `error` | The call was allowed but did not succeed: `not_found`, `invalid_input`, or `tool_error` |

The distinction matters when reviewing a log. `denied` means the agent tried something its credential or workspace does not permit — usually a sign that a scope is too narrow, or that an agent is probing boundaries. `error` usually means a stale ID, a bad argument, or a genuine bug.

Audit rows are kept for 90 days by default, and an hourly sweep removes anything older. Authentication failures that never reach a tool are not in this log; they are answered at the endpoint with `401` and a `WWW-Authenticate` challenge.

## Limits

| Limit | Value | Enforced at |
| --- | --- | --- |
| Request body | 12 MiB | Before authentication; `413` above it |
| Tool execution | 20 seconds | Per call; aborts and audits as `tool_error` |
| Requests per credential | 240 per minute | `429` with `Retry-After` |
| Inline attachment | 5 MiB per file, 5 per parent, 8 MiB combined | Attachment tools |
| Inline upload | 5 MiB per file | `files_upload` |
| Presigned upload | 5 GiB per file, 100 parts over MCP | `files_upload_begin` |
| Signed download URL | 5 minutes | Download tools |
| Upload session | 1 hour for a single PUT, up to 7 days for multipart | `files_upload_begin` returns `expiresAt` |
| Dynamic client registration | 20 per hour per IP | `/oauth/register` |
| Authorization requests | 60 per minute per IP | `/oauth/authorize` |
| Token requests | 120 per minute per IP | `/oauth/token` |

A signed download URL is a bearer secret for one object for five minutes. Do not log it, paste it into a chat, or store it in a document; mint a fresh one when you need the bytes.

Requests carrying an `Origin` header must come from the Gati app or API origin, otherwise they are refused with `403` "Forbidden origin". That blocks a malicious web page from reaching the endpoint through a victim's browser.

## Checklist before granting an agent access

1. **Decide the workspace.** If the agent only needs one, bind the credential to it. Prefer this over passing `workspaceId` on every call.
2. **Pick the smallest scope set.** Read-only for anything that answers questions, plus a write scope only where the agent must change something. See [Scopes](/docs/mcp/scopes/).
3. **Check the workspace write policy.** Leave it at `read_only` unless you have agreed that this agent may write. See [Write policy](/docs/mcp/write-policy/).
4. **Prefer OAuth for interactive clients.** The grant is per client and revocable without disturbing anything else, and the token rotates on its own.
5. **Set an expiry on API keys used by scripts and CI**, and name each key after the system that uses it.
6. **Watch the first session.** Read the [audit log](#audit-log) after the agent's first real task and confirm the calls match what you expected.
7. **Revoke when done.** Temporary access should end with a revocation, not with a forgotten key that still has 300 days left.

## Related

- [Connect an MCP client](/docs/mcp/connect/)
- [Scopes](/docs/mcp/scopes/)
- [Tools](/docs/mcp/tools/)
- [Write policy](/docs/mcp/write-policy/)
- [Ask Gati AI](/docs/guide/ask-gati-ai/) — the in-product agent, which uses a bring-your-own key and is separate from MCP
