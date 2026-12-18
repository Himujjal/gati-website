---
title: "Security and data handling"
description: "Access, encrypted secrets, bounded MCP credentials, audit logs, and unclaimed certifications."
eyebrow: "Security"
updated: 2026-12-14
---

How access is decided, what is encrypted or hashed, and how MCP credentials and audit logs work.

## Access is one model

Roles: owner, admin, member. Files: one tree, no spaces/commenter. All active members are editors by default. Restricted on a folder/file limits access to owner (creator/ancestor; workspace owner is protected owner of all roots) plus grants on it/descendants. Viewer grants work only in a restricted subtree. Workspace owner can read a restricted root; other admins cannot bypass.

Deleted tasks/milestones go to the workspace bin with `purgeAfter` = delete+30d. Restore/purge separate; permanent delete admin/owner only. No auto-sweep of expired task rows in this build. Files trash separate: own 30d sweep, empty-trash.

Personal project: owner-only, no admin exception. See [Workspaces and roles](/docs/guide/workspaces-and-roles/) and [Files and docs](/docs/guide/files-and-docs/).

## Accounts and sessions

Email/password sign-in; optional TOTP; optional Google/GitHub OAuth. Verification required in production.

## What is encrypted, hashed or signed

| Secret | Handling |
| --- | --- |
| TOTP secrets | AES-256-GCM (`AUTH_ENCRYPTION_KEY`) |
| Saved AI credentials | Encrypted (`AI_CREDENTIAL_KEY`) |
| Media URLs | HMAC-signed, short-lived (`MEDIA_URL_SECRET`) |
| MCP keys/tokens | SHA-256 hashes only; secret shown once |
| OAuth client IDs | Plain; public by design |

Self-hosted: keep keys outside backups. Restored database without them cannot read encrypted columns.

## AI keys are yours

BYOK: own key, operator endpoint. No per-user provider URL. Runs as you; writes need approval. See [Ask Gati AI](/docs/guide/ask-gati-ai/).

## How MCP credentials are bounded

- **Per-user authority.** Calls use credential user's permissions. Scopes gate features, not rows.
- **Workspace binding.** Bound credential cannot act in another workspace.
- **Hash-only storage.** Only hashes stored. Access 1h; refresh rotates; reuse revokes grant.
- **Write policy.** Workspace: enabled/read-only/disabled. Token scopes still cap writes.

Bearer token required; query credentials/foreign `Origin` refused. See [Security and audit](/docs/mcp/security-and-audit/).

## Audit

Every MCP `tools/call` writes one row: user, workspace, credential, tool, outcome, error code, duration, timestamp. Kept 90 days by default.

## What we do not claim

- No SOC 2/ISO 27001 report published.
- No subprocessor list/DPA page yet.
- No penetration-test report published.

## Reporting a problem

Report suspected vulnerabilities to [privacy@usegati.com](mailto:privacy@usegati.com) with "security" in the subject. Never paste credentials, tokens, or customer data in the report.

## Related

- [Scopes](/docs/mcp/scopes/)
- [Write policy](/docs/mcp/write-policy/)
- [Self-hosting](/self-hosted/)
