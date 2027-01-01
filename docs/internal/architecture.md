---
title: Architecture
description: How files become a website, and the rules that keep it simple.
---

> **The filesystem is the source of truth, and Docweave generates everything else.**

`docs/` is only ever read. The output is only ever generated, and is not committed.

## The document model

```text
docweave.yaml + docs/
  │ loadProject    read files, start plugins, parse        cli/src/project.ts
  ▼
Project            settings, pages and folders as written
  │ buildSite      inheritance, visibility, order, tabs    core/src/site/build-site.ts
  ▼
Site               the pages and navigation of one build
  │ generateSite   draw, check references, add files       cli/src/output/generate.ts
  ▼
output files       written by build, served by dev
```

**Start with `packages/core/src/model.ts`.** It describes every type that passes between these steps, and follows one page through them. A test runs that example.

- **A page's contents are a tree of blocks.** A block is either a component, with options and children, or a piece of Markdown. All page formats become the same tree.
- **The tree ends at Markdown,** which stays source text. Nothing needs its structure before it is drawn, and `markdown-it` parses and draws in one step. Headings and searchable text are found on the way, and are part of `RenderedPage`.
- **`SourcePage` and `Page` are different things.** A `SourcePage` is a file and only what it says. A `Page` is part of one site, with everything inherited worked out. One project gives several sites, some files have no page in them, and generated pages have no file.
- **Mistakes go into one list,** which each step receives and adds to. No step stops at the first one.

Three words are easy to mix up. **Visibility** is a page's own setting. **Audience** is who a build is for, `public` or `internal`. A **preview** is what `dev` shows the author: the public site, with every page in it. `buildSite` is the only place that brings them together. None of them is about a page's subject.

## Packages

| Package | Contents |
|---|---|
| `plugin` | The public contract, published as `docweave/plugin` |
| `core` | The document model, and everything that makes a site from sources |
| `api` | The [API reference](./api-reference.md), from symbols to pages |
| `renderer` | Drawing a site: built-in blocks, regions, page layout, theme |
| `browser` | Search, tabs, copy buttons, table of contents, starting interactive blocks |
| `cli` | The commands, loading plugins, running hooks, reading and writing files |
| `adapter-typescript`, `adapter-rust` | Plugins that read one language. Published as packages of their own |

<Diagram title="Arrows show what each package imports. api, renderer and cli also import plugin directly">

```mermaid
flowchart TB
  cli --> api & renderer & browser
  api --> core
  renderer --> core
  cli --> core
  core --> plugin
  adapters["Both adapters"] --> plugin
```

</Diagram>

`extensions` holds the plugins of Docweave's own site.

`test/boundaries.test.ts` enforces the rules between them:

- Only `cli` and the adapters access files.
- No other package imports an adapter, and a site without API reference never loads `api`.
- Nothing outside an adapter depends on which language it is.
- Only `cli/src/output/bundle.ts` knows which bundler is used.
- `plugin` imports nothing, and Docweave's own plugins import only `docweave/plugin`.

### Inside a package

A folder is one responsibility, and its lower neighbours don't know about it. The same test enforces the order below, where each folder may import only those to its left:

| Package | Order |
|---|---|
| `core` | `model.ts`, `routes`, `config`, `content`, `site` |
| `renderer` | `theme`, `drawing`, `content`, `document` |
| `cli` | `plugins`, `reference.ts`, `project.ts`, `output`, `commands` |

| Folder | Holds |
|---|---|
| `core/src/routes` | Which files are pages, their addresses, and what links point to |
| `core/src/config` | Reading and checking what authors set: `docweave.yaml`, `layout.yaml`, the theme, and options of blocks and plugins |
| `core/src/content` | Turning a page file into blocks, from any format, and checking them |
| `core/src/site` | Pages, navigation, what plugins see of them, and the manifest |
| `renderer/src/theme` | The stylesheet |
| `renderer/src/drawing` | What all drawing uses: its context, links, icons, regions, safe HTML |
| `renderer/src/content` | The content of a page |
| `renderer/src/document` | The complete HTML file around it |
| `cli/src/plugins` | Loading plugins, checking what they add and running their hooks |
| `cli/src/output` | Making every file of a site, including the browser code of plugins, and writing them |
| `cli/src/commands` | One file for each command, and how mistakes are printed |

`plugin` and `browser` have no folders. Each of their files is already one part of the contract, or one feature of a page.

A new file goes in the folder of its subject. A new folder needs at least two files that change together. Files at the top of `src` are entry points, or are used by several folders.

## Where a fact lives

| Fact | Home |
|---|---|
| Which pages exist, and their addresses | The filesystem |
| What a page is called and who may see it | That page |
| How a folder is shown, and defaults below it | That folder's `layout.yaml` |
| What the site is | `docweave.yaml` |

`docweave.yaml` can't list, name or order pages. A page can't set its order, because it can't see its neighbours. The reference for [docweave.yaml](../reference/docweave-file.md) and [layout.yaml](../reference/layout-file.md) lists the settings.

## A build

1. **Find** every file in every docs folder, and add pages from plugins and from code.
2. **Plan routes** from the paths alone, and report conflicts.
3. **Read** pages and layouts, and report mistakes with their lines.
4. **Build the site,** one library at a time: inheritance, visibility, order, tabs. Excluded pages end here.
5. **Render** a complete HTML file for every route.
6. **Check** every link, heading, image and icon used while rendering.
7. **Write,** only if there were no mistakes. Otherwise the last build stays.

`loadProject` does steps 1 to 3, `buildSite` step 4, `generateSite` steps 5 and 6, and `writeSite` step 7. `check` stops before step 7. `dev` runs steps 1 to 6 with the same code and serves the result from memory. It shows mistakes on the page and includes internal and private pages.

The output folder is emptied first, but only if Docweave made it.

### Three steps that stay separate

| | Route planning | Navigation | Manifest |
|---|---|---|---|
| **Question** | Which files are pages, and where? | How are they grouped, named and ordered? | What does this site contain? |
| **Input** | Paths only | Routes and settings | The finished site |

They run in one direction. Navigation can't change a route, and nothing is built from the manifest. The sidebar is written into each page, so it needs no JavaScript.

## Routes

The [user guide](../writing/files-and-folders.md) has the rules. Behind them:

- **Names are used exactly as written.** An address that differs from its file has to be explained and remembered.
- **A conflict is always an error** that names every file. Nothing wins silently.
- **`auth.md` beside `auth/` is an error even if the folder has no index,** so there is one way to write a folder's page.
- **Capitals are ignored when comparing,** as many hosts do.
- **`[name]` and `@name` are errors,** so they can gain a meaning later.
- **A folder without an index gets a generated list.** No part of an address is a dead end. These lists are in no navigation, search or manifest.
- **`_` files are published only if a page uses them,** so a forgotten draft can't be. `_public` is the exception.
- **`.yml` is an error,** to keep one spelling.

### Why `index.md`

| Option | Why not |
|---|---|
| `README.md` | Repositories already hold READMEs for contributors, which would become public pages |
| `page.md` for every page | Twice the files and folders, all with one name |
| `guides.md` beside `guides/` | Splits a section over two places |
| `_index.md` | Clashes with `_` meaning "not a page" |

## Inheritance

A page's own setting wins, then the nearest folder's `defaults`, then the next one up. A value replaces the inherited one completely. Lists and groups are never merged, so the answer is always found in one file. `visibility` is the [exception](./project-model.md#audiences).

`order` is a set of corrections, not a registry: an unlisted page always appears, and a name that doesn't exist is an error. That is how renamed files are noticed.

## Output

The [command line page](../reference/cli.md#what-build-writes) lists the files. What they promise:

- **It works anywhere.** Links are relative, and no page asks another server for anything. A short script adds the final slash that some hosts leave out, because relative links depend on it.
- **`404.html` can't use relative links,** since hosts show it at any depth. It uses the path in `url`, or `/`. The internal site has no `url`, so its 404 page is only right at the root of a domain.
- **`manifest.json` is public and stable.** Search uses it if the full index can't be loaded. Everything else works without it. Its `version` changes with its format.
- **`llms.txt` comes from the manifest,** so it can't mention an excluded page. It follows version 2.1 of [the proposal](https://llmstxt.org). There is no `llms-full.txt`: it isn't in the proposal, and a large site would be too big for the tools it is meant for.
- **`.nojekyll` is the only file for one host.** GitHub Pages needs it to serve `_docweave`.

## Search

- **The build writes sections, and the browser groups them.** `search.json` has an entry for each heading, so a match can lead to its place. A result is a page, so the reader sees each page once.
- **Every paragraph is a line of the entry's text.** An excerpt stays inside one, and never runs from a sentence into the code below it.
- **Similar words are a second attempt.** Mixed with exact matches, they make it unclear why a page was found.
- **It is all in `browser/src/search.ts`.** Finding, grouping and excerpts don't touch the page, so tests run them directly.

## Safe HTML

- **All HTML is written with `html`,** the same function plugins use. It escapes every value for text and quoted attributes.
- **Escaping doesn't make a link safe.** `javascript:` links are refused when settings and options are read, and by `markdown-it`.
- **CSS and scripts are never built with it.** Theme values must match strict patterns, because they go into the stylesheet as they are.
- **`raw` skips escaping,** so a test lists the files that may use it.

## Appearance

- **The sidebar's emphasis shows where the reader is,** not how deep an item sits. The current page and the folders around it are at full strength.
- **All motion is one block of CSS,** with durations from `--dw-fast`, `--dw-normal` and `--dw-ease`. A test fails on any other duration. When animations are off, the block isn't written and a rule stops all others. `prefers-reduced-motion` does the same.
- **Blocks never widen the page.** What is too wide scrolls inside its own box. All formats share one table renderer.
- **The theme is in the CSS layer `docweave`,** and plugins in `docweave-plugins`. An author's stylesheet is in neither, so it wins with simple selectors.

## The npm package

Everything is published as `docweave`. `scripts/pack.mjs` merges the internal packages into it, because nobody should depend on them and the `@docweave` name on npm belongs to someone else. Libraries stay normal dependencies. Each language is a package of its own, so TypeScript's compiler is installed only by those who use it.

`scripts/smoke-test.mjs` proves it in CI, on Linux and Windows. It installs the package in an empty project, builds a site with a local and a packaged plugin, two libraries and a reference for each language, and requests every file from a plain server in a subfolder. It fails if anything is missing or comes from another server.
