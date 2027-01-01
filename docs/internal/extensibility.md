---
title: Extensibility
description: The reasons behind plugins, blocks, regions, hooks and examples.
---

> **The default is complete. Everything around it is open, through a few documented doors.**

How to use the contract is in the public docs: [plugins](../extending/plugins.md), [blocks](../extending/blocks.md), [regions and hooks](../extending/regions-and-hooks.md) and [theme](../extending/theme.md). It is experimental until 1.0.

Each step up is for a need the one before can't meet: settings, then a stylesheet, then a local plugin, then a package. The last two are one mechanism.

## What can be changed

| Capability | Configured | Extended | Replaced |
|---|---|---|---|
| Routes, conflicts, link checks, visibility | Visibility | Add pages | **Never** |
| Navigation | Order, tabs, titles | | By region |
| Blocks | Options | Add blocks | By name |
| Appearance | `theme`, `stylesheet`, `animations` | Theme plugin | By layers |
| Parts of a page | Logo, links, action | Fill or wrap | By region |
| Templates | Per page or folder | *Later* | *Later* |
| API model and reference pages | Which packages | Regions and blocks | Drawing of its blocks |
| Languages | Which one | **Yes** | Yes |
| Search | | Change entries | *Later* |
| `sitemap.xml`, `llms.txt` | | Add other files | A file in `_public` |

What can never be replaced is what makes a site trustworthy: one owner per address, checked links, and private pages that stay private.

## The contract

- **Plugins are always listed.** Finding them in `node_modules` would let any dependency change a site.
- **`setup` returns what a plugin adds,** before any content is read. That is its declaration, and `docweave plugins` prints it. A second one in `package.json` could disagree with it.
- **Where one answer can win, two are an error.** Where answers combine, the author's order decides.
- **Checking and describing what a plugin adds** is in one file, `cli/src/plugins/contributions.ts`.
- **What plugins see is a separate view,** made in `core/src/site/plugin-views.ts`, so the document model can change without breaking them. A missing value is absent there, never `undefined`.
- **Built-in blocks use the same definitions as plugins,** which proves the contract is enough.
- **There is no hook around drawing.** Blocks and regions cover it, while a general one would expose internal data and order. A new hook needs a plugin that can't be written without it.
- **Inputs are copies, and excluded pages are never among them.** A page added by a plugin takes on its folder's visibility. This prevents accidents, not attacks: a plugin is code on the author's computer.
- **`api` is one number for the whole contract.** Adding something optional keeps it. Removing or changing something raises it, and the previous number keeps working for at least one major release.

| Public | Internal |
|---|---|
| `docweave/plugin` and its types | `core`, `renderer` and `browser` |
| Settings files and folder conventions | HTML structure and `dw-` class names |
| `--dw-color-*`, `--dw-font-*`, `--dw-size-*`, motion values | Other CSS properties |
| Block, region and hook names | Order and data of build steps |
| `manifest.json` | `search.json` |

## Browser code

A block draws static HTML and may add a browser module. Docweave marks the element, loads the module and passes the options. It doesn't know which framework is inside. If the module fails, the static HTML stays.

Docweave bundles that code with Rolldown:

| Option | Why not |
|---|---|
| Plugin authors bundle | Even ten lines in a local file would need a build step, and mistakes would appear only in the browser |
| Packages from a CDN | Sites would depend on another server |
| esbuild | About 18 MB smaller, but a second bundler beside the one Docweave is built with |

Rolldown is over half of the installed size, about 30 of 55 MB when measured on 2026-12-30. `node scripts/smoke-test.mjs --size` measures it again. It is loaded only if a plugin has browser code, and readers never pay for it. No part of the contract mentions it, so it can be exchanged.

CSS imports, Vue and Svelte files aren't supported. They would expose the bundler's plugins, and with them its version.

## Examples and running them

An `example` holds what an example *is*: its description, files, output and symbols. Nothing in it says whether it can run. A provider adds to it through the `example-actions` region, so removing one changes no content and several can offer the same example.

Running code inside the page would need a panel under the code. That is a new region, not a change to examples.

## Known limits

| Limit | Until |
|---|---|
| Two packages that define the same block can't be used together | It happens in practice |
| Plugins can't add templates | A layout that regions can't express |
| The search engine can't be replaced | A real provider to test it with |
| Block options can't hold groups, except in blocks that Docweave makes itself | An author needs one |
