---
title: "Your first workspace"
description: "Create a Gati account, make a workspace, invite your team, and see what a new member gets on first sign-in."
section: "Getting started"
order: 30
status: stable
---

A Gati account is one person. A workspace is where work lives: its channels, projects, files, and members. One account can belong to several workspaces, and you can switch between them without signing out.

## Sign up

Use the hosted instance at [app.usegati.com/sign-up](https://app.usegati.com/sign-up), or the app you started locally at `http://localhost:8081`. Both run the same client against a different API.

Signing up with email and password asks for your full name, email, password, and a confirmation. If the instance has OAuth configured, Google and GitHub sign-in sit alongside the form. Email and password signup requires verifying the address before the app issues a session; in production that check is always enforced, and on a local instance without SMTP configured you can enter any verification code.

## Create a workspace

A fresh account belongs to no workspace yet, so the app opens on a welcome screen with a single action: **Create a workspace**. The sheet asks for a name — up to 60 characters — and nothing else. The name is the only decision; access, structure, and defaults are set up for you.

Creating a workspace commits several rows in one transaction: the workspace itself, your membership, your **personal project** named `Personal`, and the root folder the drive hangs from. A default `general` channel is created immediately after. The project is yours alone — readable only by its owner, with no administrator exception — and any task inside it is assigned to you.

## What a member sees on first sign-in

The shell has one navigation rail with Search, Updates, Chat, Projects, Files, AI, and Settings.

| Surface | What is there on day one |
| --- | --- |
| Projects | Your `Personal` project. Team projects appear once someone creates one and adds you. |
| Files | A `My Files` root folder, `Recent`, `Starred`, `Shared with me`, a `Private` section, `Team folders`, and `Trash`. |
| Chat | `general`, the workspace's default channel, which every member joins automatically, plus whatever channels and direct messages you are added to. |
| Updates | Your personal notification inbox, empty at first. |
| AI | The assistant directory, if the instance has the AI package enabled. |

`My Files` is the workspace's shared tree: every member can create folders and upload into it. Your private space is separate. The `Private` section offers **Create My Drafts**, which makes a restricted folder — outside the inherited access every member gets. Only you, the workspace owner (ownership of a root folder outranks a restriction), and anyone you explicitly share with can read inside it; an admin cannot. What an admin can do is administrative: manage membership, rename the workspace, and permanently delete items from the bin.

## Invite people

Invites are an admin action. Open **Settings → Invite members**, enter one or more email addresses separated by commas, and send. Each invite is a link tied to a code and expires after seven days; the same screen lists pending invites, so you can resend or revoke one before it is used.

The recipient opens the link and sees the workspace name and its `@slug`, then chooses **Accept** or **Decline**. Someone who is not signed in is asked to sign in or sign up first, and someone who is already a member is told so and offered a link into the workspace. A used, revoked, or expired invite says which of those it is rather than failing silently.

Accepting creates that person's membership and their own personal project in the same transaction, so a new member starts with the same private space you did. Their role is `member`. An owner or admin can promote a member to `admin` or demote an admin back to `member` in **Settings → Users**; the owner row itself cannot be demoted there.

Three roles exist, ranked `owner > admin > member`. Module-level roles sit on top of that: a project has `admin` and `member`, and a channel has `admin` and `member`. Channel membership is always explicit — being a workspace admin gives you no entry to a channel you were not added to.

## Moving between workspaces

The workspace switcher lives at the top of the navigation rail. It lists the workspaces your account belongs to, opens the create sheet for a new one, and switches the active workspace. Switching closes the previous workspace's local scope and opens the new one, which is why the app reloads its data rather than mixing two workspaces in one view.

If you work across two accounts, the account sheet can hold more than one signed-in account and switch between them the same way.

## Where to go next

- [Offline and sync](/docs/getting-started/offline-and-sync/) explains what the app does while you are offline and how a write reaches the server.
- [Run Gati locally](/docs/getting-started/run-locally/) covers a self-hosted instance if you would rather not use the hosted one.
- The source, including the workspace, invite, and role code paths this page describes, is at [git.aiapps.cool/ghost-n-steel/gati-app](https://git.aiapps.cool/ghost-n-steel/gati-app).
