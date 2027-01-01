---
title: Regions and hooks
description: Change the parts of a page, and take part in the build.
icon: panels-top-left
---

A **region** changes what is around your content, such as the footer. A **hook** runs your code at a certain moment while the site is built. Both are part of a [plugin](./plugins.md).

## Regions

A region is a named part of the page. Your function receives what is there so far as `content` and returns what should be there:

```js
regions: {
  // Add: keep the content and write something beside it
  footer: ({ content, site }) => html`${content}<p>© ${site.name}</p>`,
  // Wrap: put something around it
  toc: ({ content }) => html`<div class="my-toc">${content}</div>`,
  // Replace: leave it out
  "not-found": ({ link }) => html`<h1>Lost?</h1><a href="${link("/")}">Go home</a>`,
}
```

<PageMap title="Regions on a page with the doc template" show="regions" />

On `landing` pages, the introduction panel with `hero` takes the place of the sidebar, and there is no `toc`.

| Region | Holds | Shown on |
|---|---|---|
| `head` | Nothing. For metadata and scripts | Every page |
| `brand` | The logo and name | Every page |
| `header-end` | The `action` link | Every page |
| `sidebar-top` | The search button | `doc` pages, and the menu on small screens |
| `navigation` | The list of pages. Drawn in the sidebar and in the menu | `doc` pages |
| `sidebar-bottom` | Social links and the light and dark switch | `doc` pages, and the menu on small screens |
| `hero` | The text of the introduction panel | `landing` pages |
| `content-top` | Nothing | Every page |
| `content-bottom` | Previous and next links. Empty on other templates | Every page |
| `toc` | "On this page" | `doc` pages |
| `footer` | Nothing. Shown at the end of every page | Every page |
| `not-found` | The text of the "not found" page | That page |
| `example-actions` | Links on an [example](../writing/components.md#example) | Each example |

Functions receive:

| Value | Holds |
|---|---|
| `content` | What is in the region so far |
| `page` | This page's address, title, description and template |
| `site` | The site's name and settings, all listed pages, and the navigation |
| `link(href)`, `icon(name)` | The same helpers as in [blocks](./blocks.md#drawing) |
| `example` | Only in `example-actions`: the example's files, output and options |

<Diagram title="Two plugins that use the same region">

```mermaid
flowchart LR
  own["Docweave's<br/>content"] --> first["First plugin"]:::yours
  first --> second["Second plugin"]:::yours
  second --> page["The page"]
```

</Diagram>

If several plugins use a region, each receives the result of the one before. Unlike a block's `render`, these functions can't be `async`. Load data in `setup` instead.

### Example: analytics

```js title="extensions/analytics.js"
import { definePlugin, html } from "docweave/plugin";

export default definePlugin({
  name: "analytics",
  api: 1,
  options: { src: { kind: "url", required: true } },
  setup: ({ options }) => ({
    regions: {
      head: ({ content }) => html`${content}<script defer src="${options.src}"></script>`,
    },
  }),
});
```

## Hooks

Hooks are moments in a build:

<Diagram title="A build from top to bottom. Strong outlines are hooks">

```mermaid
flowchart TB
  start["Read the docs folder"] --> pages(["<b>pages</b><br/>add pages"]):::yours
  pages --> plan["Plan and draw every page"]
  plan --> validate(["<b>validate</b><br/>report mistakes"]):::yours
  validate --> search(["<b>search</b><br/>change search entries"]):::yours
  search --> files(["<b>files</b><br/>add files"]):::yours
  files --> ok{"Any mistakes?"}
  ok -->|no| write["Write the site"]
  ok -->|yes| stop["Stop. Nothing is written"]
  write --> done(["<b>done</b><br/>the site is ready"]):::yours
```

</Diagram>

| Hook | When | Receives | Returns |
|---|---|---|---|
| `pages` | Before anything is planned | `site`, without pages or navigation | Pages to add |
| `validate` | After pages are drawn | `site`, `pages` | Mistakes, which stop the build |
| `search` | Before the search index is written | `site`, `entries` | The entries to use |
| `files` | Before the site is written | `site`, listed `pages` | Files to add |
| `done` | After `docweave build` has written the site | The `folder` and its `files` | Nothing |

Hooks may be `async`. All except `done` must return a list, which can be empty. `dev` and `check` run every hook but `done`.

### Add pages

This one publishes a page made from a changelog:

```js title="extensions/changelog.js"
import { readFile } from "node:fs/promises";
import { definePlugin } from "docweave/plugin";

const file = new URL("../CHANGELOG.md", import.meta.url);

export default definePlugin({
  name: "changelog",
  api: 1,
  setup: () => ({
    hooks: {
      async pages() {
        const source = await readFile(file, "utf8");
        return [{ file: "changelog.md", source: `---\ntitle: Changelog\n---\n${source}` }];
      },
    },
  }),
});
```

`file` is where the page would be in the docs folder. For a [library](../writing/libraries.md), write it from the project: `packages/core/docs/changelog.md`. It can also be a `layout.yaml`. `docweave dev` doesn't watch files outside `docs` and the plugin's folder, so restart it after editing the changelog.

### Check your own rules

```js
hooks: {
  validate: ({ pages }) =>
    pages
      .filter(({ description }) => description === undefined)
      .map(({ file }) => ({ file, message: "This page needs a description" })),
}
```

### Change search

```js
hooks: {
  // Leave the changelog out of search
  search: ({ entries }) => entries.filter(({ route }) => route !== "/changelog"),
}
```

### Add files

```js
hooks: {
  files: ({ pages }) => [
    { path: "pages.json", contents: JSON.stringify(pages.map(({ route, title }) => ({ route, title }))) },
  ],
}
```

## Limits

Hooks can add to a site, but not get around its rules:

- They receive copies. Only what they return has an effect.
- An added page is checked like any file: its address, settings, links and visibility.
- An added page can't replace an existing one, and an added file can't replace one that Docweave makes.
- Search results can only lead to pages that search already contained.
- Pages that a build leaves out are never passed to a plugin.

A region or hook that fails is reported with the plugin's name, and stops a build. If `done` fails, the site has already been written, but the command still reports the failure.

The [plugin API](../reference/plugin-api.md) lists every field of these values.
