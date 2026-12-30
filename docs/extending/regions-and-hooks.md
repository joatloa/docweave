---
title: Regions and hooks
description: Change the parts of a page, and take part in the build.
icon: panels-top-left
---

## Regions

A region is a named part of the page. A plugin's function receives what is there so far as `content` and returns what should be there. Return more to add, wrap it, or leave it out to replace it.

```js
regions: {
  footer: ({ content, site }) => html`${content}<p>© ${site.name}</p>`,
}
```

| Region | Holds |
|---|---|
| `head` | Nothing. For metadata and scripts |
| `brand` | The logo and name |
| `header-end` | The `action` link |
| `sidebar-top` | The search button |
| `navigation` | The list of pages. Drawn in the sidebar and in the menu on small screens |
| `sidebar-bottom` | Social links and the light and dark switch |
| `hero` | The text of the introduction panel |
| `content-top` | Nothing |
| `content-bottom` | Previous and next links |
| `toc` | "On this page" |
| `footer` | Nothing. Shown at the end of every page |
| `not-found` | The text of the "not found" page |
| `example-actions` | Links on an [example](../writing/components.md#example) |

Functions also receive `page`, `site`, and the `link` and `icon` helpers. `site` includes all public pages and the navigation.

## Hooks

Hooks are moments in a build:

<Diagram title="Where hooks take part in a build">

```mermaid
flowchart LR
  pages([pages]) --> plan[Plan and draw pages]
  plan --> validate([validate])
  validate --> search([search])
  search --> files([files])
  files --> write[Write the site]
  write --> done([done])
```

</Diagram>

| Hook | When | Receives | Returns |
|---|---|---|---|
| `pages` | Before anything is planned | `site` | Pages to add |
| `validate` | After pages are drawn | `site`, `pages` | Mistakes, which stop the build |
| `search` | Before the search index is written | `site`, `entries` | The entries to use |
| `files` | Before the site is written | `site`, `pages` | Files to add |
| `done` | After `docweave build` has written the site | The folder and its files | Nothing |

This one publishes a page made from a changelog:

```js
hooks: {
  async pages() {
    const source = await readFile("CHANGELOG.md", "utf8");
    return [{ file: "changelog.md", source: `---\ntitle: Changelog\n---\n${source}` }];
  },
}
```

## Limits

Hooks can add to a site, but not get around its rules:

- They receive copies. Only what they return has an effect.
- An added page is checked like any file: its address, settings, links and visibility.
- An added file can't replace one that Docweave makes.
- Search results can only lead to pages that search already contained.
- Pages that a build leaves out are never passed to a plugin.

A hook that fails is reported with the plugin's name, and stops a build.
