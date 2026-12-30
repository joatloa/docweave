---
title: Decisions
description: What was decided, and why. Change an entry when the decision changes.
---

Reasons that need more than a sentence are on the page about that part.

## Product

| Decision | Why |
|---|---|
| **The author maintains no web project.** No framework, template or site code | It is the reason Docweave exists. A feature that needs one doesn't fit |
| **The filesystem is the source of truth** | A list of pages is a second truth that goes stale |
| **A build step,** instead of drawing pages in the browser | A browser can't list a folder. The first version needed a page list, and had no clean addresses or private pages. The cost is that a host must run a command |
| **The output stands alone** | No host, server or service can take a site down |
| **API reference is optional** | A library in any language gets a complete site |
| **Mistakes stop the build** | A broken link should never reach a reader |
| **Libraries and audiences are separate** | One is about content and the other about readers. See the [project model](./project-model.md) |
| **A site is chosen by the command,** not configured | Most projects have one, and a setting that includes internal pages could be committed by mistake |

Docweave doesn't aim to replace docs.rs and similar hosts, to host sites, or to be a general site builder, a CMS or an online editor.

## Content

| Decision | Why |
|---|---|
| **Markdown with component tags,** and YAML and JSON as equals | Easy to write, and readable on a code host |
| **Not MDX.** Tags take text options only | No code runs while building, errors have line numbers, and exports can read pages as text |
| **Raw HTML is shown as text** | One way to add structure, and it always exports cleanly |
| **Authors link to files,** not addresses | The same link works on a code host and on the site |
| **The introduction panel is an inherited layout setting** | It stays in place across landing pages, and each library can have its own |

## Implementation

| Decision | Why |
|---|---|
| **No site framework.** TypeScript renders HTML | The output needs little JavaScript, and a framework's routing would compete with ours |
| **`build` and `dev` share one generator** | A preview that differs from the result is worse than none |
| **Libraries for solved problems,** but no UI framework | Less code to maintain. Only MiniSearch and the Geist font reach readers |
| **The look follows better-auth.com's layout,** with our own artwork and text | A proven design for a library site |
