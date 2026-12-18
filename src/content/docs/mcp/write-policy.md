---
title: "Write policy"
description: "How the three workspace write-policy modes interact with the MCP_WRITE_POLICY environment variable, and what read-only does to each write tool."
section: "MCP"
order: 50
icon: "shield"
updated: 2026-12-14
---

Scopes decide what a credential is allowed to attempt. The write policy decides whether writes happen at all in a workspace. It is the control a workspace owner has over every connected agent, regardless of which key or OAuth client someone created.

There are three modes:

| Mode | Reads | Writes | Whole endpoint |
| --- | --- | --- | --- |
| `enabled` | allowed | allowed | open |
| `read_only` | allowed | refused | open |
| `disabled` | refused | refused | refused |

## Where the mode is set

Two places, and both apply.

**Per workspace, in the app.** Open **Settings → Integrations → MCP Server** and use the *Workspace Write Safety* control. It offers Read & Write, Read-only, and Disabled. Only an owner or admin of the workspace can change it; other members see the current mode and the effective mode but cannot edit. The same control is available over HTTP:

```bash
# Read the workspace policy and its effective mode
curl -s https://api.usegati.com/mcp/policy/<workspaceId> \
  -H "Authorization: Bearer $GATI_SESSION_TOKEN"

# Change it (owner or admin only)
curl -s -X PUT https://api.usegati.com/mcp/policy/<workspaceId> \
  -H "Authorization: Bearer $GATI_SESSION_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"mode": "read_only"}'
```

The read response returns `mode` (the workspace setting, `enabled` when never set), `effectiveMode` (after the environment override), `envOverride` (the environment value or `null`), and `canEdit`. Both routes take the signed-in session token the app uses, not an MCP credential.

**Per deployment, with `MCP_WRITE_POLICY`.** The API server reads this environment variable at request time. Valid values are `enabled`, `read_only`, and `disabled`, case-insensitive; anything else, or no value at all, means no override. It is a ceiling for the whole deployment: use it to pin a self-hosted instance to read-only, or to switch MCP off entirely without touching any workspace.

## How the effective mode is computed

The effective mode is the most restrictive of the two, evaluated in this order:

1. `MCP_WRITE_POLICY=disabled` → `disabled`, no matter what the workspace says.
2. The workspace mode is `disabled` → `disabled`.
3. `MCP_WRITE_POLICY=read_only` or the workspace mode is `read_only` → `read_only`.
4. Otherwise → `enabled`.

A workspace with no stored policy counts as `enabled`, so the environment variable alone can hold a deployment in read-only. The reverse is not true: a workspace cannot lift an environment-imposed `read_only` or `disabled` back to `enabled`.

> **Note.** `defaultWritePolicy` in the `/mcp/meta` response reports the environment value, or `enabled` when the variable is unset. It describes the deployment default, not any particular workspace's effective mode.

## Where it is enforced

The policy is checked twice, because a credential is not always tied to one workspace.

**At the endpoint, using the bound workspace.** Before any tool runs, the server resolves the policy for the workspace the credential is bound to. `disabled` ends the request with `403` and a JSON-RPC error, "MCP access is disabled for this workspace". `read_only` means write tools are never registered for that request.

**Inside each tool, using the resolved workspace.** Every tool resolves its target workspace first, and that resolution re-checks the effective mode. `disabled` fails with the `policy_blocked` code and "MCP access is disabled for this workspace"; a write tool in `read_only` fails with `policy_blocked` and a message saying write operations are disabled by the workspace policy.

The second check is what makes unbound credentials safe. A credential that can reach several workspaces holds no single policy at the endpoint, so write tools are registered; the refusal happens per call, against the workspace the call actually targets. A credential bound to a `read_only` workspace never sees write tools at all.

## What read-only does to each write tool

Under `read_only`, a credential bound to that workspace never receives the 13 write tools: they are not registered, so they are absent from `tools/list` and a client cannot call them. They are:

| Area | Tools |
| --- | --- |
| Projects and tasks | `projects_create`, `projects_update`, `tasks_create`, `tasks_update` |
| Chat | `messages_send` |
| Files | `files_folder_create`, `files_doc_create`, `files_sheet_create`, `files_rename`, `files_content_update`, `files_upload`, `files_upload_begin`, `files_upload_complete` |

If a write request does reach a registered write tool — the policy changed after the client cached its tool list, or an unbound credential targeted a `read_only` workspace — the call fails before touching data:

```json
{
  "isError": true,
  "content": [
    { "type": "text", "text": "Write operations are disabled by workspace MCP policy" }
  ]
}
```

That failure is audited as `denied` with error code `write_policy_blocked`. Nothing is written, and no partial state is left behind.

Read tools are unaffected by `read_only`. All 14 read tools keep working, including the download tools.

Under `disabled`, nothing works: the endpoint refuses the request outright for a bound credential, and for an unbound one every tool that resolves a workspace fails `policy_blocked`. The two tools that never resolve a workspace — `gati_whoami` and `workspaces_list` — still answer, because they only report who the credential is and which workspaces it can reach. That is deliberate, so a client can diagnose a disabled workspace rather than seeing a blank error. This is the switch to use when a workspace should be invisible to agents for a while.

## Scopes and policy together

Both gates must allow a write:

| Scopes | Workspace mode | Result |
| --- | --- | --- |
| Read-only | `enabled` | Write tools absent — the credential never had them |
| Read & Write | `read_only` | Write tools absent (bound) or fail `policy_blocked` (unbound) |
| Read & Write | `disabled` | Endpoint refuses the request |
| Read & Write | `enabled` | Writes allowed where the user also has item permission |

A write needs the write scope, an `enabled` workspace, and the user's own permission on the item. Losing any one of them stops the write.

## Recommended posture

For a team rolling this out:

1. **Start every workspace at `read_only`.** It is the mode that still delivers value — agents read boards, search, and answer questions — while removing the chance of an agent editing production work on day one.
2. **Use a read-only credential for research agents.** A `read_only` workspace plus a read-only key means the write tools do not exist in the session at all, which is a stronger guarantee than a policy error and produces cleaner agent behaviour.
3. **Enable writes per workspace, not per deployment.** Turn on only the workspace where automation has been agreed, and only after someone has watched the agent's [audit log](/docs/mcp/security-and-audit/) in read-only mode.
4. **Bind write credentials to one workspace**, and give them an expiry. An unbound write credential is the combination with the largest blast radius.
5. **Pin the ceiling with `MCP_WRITE_POLICY=read_only`** on any instance that is not meant to be written to by agents, including staging and demos.
6. **Review the mode after reorganising workspaces.** The policy lives on the workspace, so a workspace that is replaced by a new one starts at `enabled` again.

> **Note.** The write policy is not a per-user permission. It applies to every MCP credential touching the workspace, including OAuth grants created by admins. Per-user limits come from workspace membership and item permissions, described in [Scopes](/docs/mcp/scopes/).
