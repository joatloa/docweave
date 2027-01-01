---
title: layout.yaml
description: How one folder is presented, and defaults for the pages below it.
icon: panel-left
---

Any folder inside `docs` can have a `layout.yaml`, and so can `docs` itself. The file and all its settings are optional.

```yaml title="docs/guides/layout.yaml"
title: Guides
icon: book-open
order: [installation, "...", faq]
defaults:
  template: doc
```

The settings at the top are about this folder. Those under `defaults` are about the pages in it.

## This folder

These settings are never inherited by the folders inside.

| Setting | Purpose |
|---|---|
| `title` | The section's name. Taken from the folder name if missing. |
| `icon` | An [icon](./docweave-file.md#icons) beside the name. |
| `order` | The [order](../writing/files-and-folders.md#order) of pages and folders. |
| `tab` | `true` gives a folder directly inside `docs` its own [header tab](../writing/files-and-folders.md#tabs). |

In `docs/layout.yaml`, `title` names the tab that everything without its own tab shares. It is "Docs" by default. `icon` and `tab` have no effect there, so they are reported as mistakes.

## Defaults

Everything under `defaults` applies to all pages below, at any depth.

| Setting | Purpose |
|---|---|
| `template` | The page [template](../writing/pages.md#templates). |
| `visibility` | Who can [see the pages](../writing/pages.md#visibility). |
| `listed` | `false` keeps the pages [out of navigation and search](../writing/pages.md#unlisted-pages). |
| `hero` | The [introduction panel](#introduction-panel). |

### Which value wins

A page's own setting wins, then the nearest folder's, then the next one up. A value replaces the inherited one completely.

<Diagram title="Where a page's template comes from">

```mermaid
flowchart TB
  page{"Set on<br/>the page?"} -->|no| near{"In this folder's<br/>defaults?"}
  near -->|no| up{"In a folder<br/>above?"}
  up -->|no| own["Docweave's<br/>default"]
  page -->|yes| use["Use that value"]
  near -->|yes| use
  up -->|yes, the nearest| use
```

</Diagram>

```text
docs/
  layout.yaml          defaults: { template: page }
  about.md             page, from docs/layout.yaml
  guides/
    layout.yaml        defaults: { template: doc }
    install.md         doc, from guides/layout.yaml
    welcome.md         landing, if the page itself says so
```

The exception is `visibility`, where the strictest value wins, so a page can't escape a private folder by accident. From the least to the most strict: `public`, `internal`, `private`. In the same way, a page can't be listed if a folder above it has `listed: false`.

## Introduction panel

The panel stays beside every page that uses the `landing` template. On screens up to 1024 pixels wide, it moves above the page and is only as tall as its text. To have one on your homepage, set `template: landing` in `docs/index.md` and describe the panel here:

```yaml title="docs/layout.yaml"
defaults:
  hero:
    title: Services that stay up
    description: A small runtime for reliable services.
    announcement: { label: Version 2 is out, href: changelog.md }
    actions:
      - { label: Get started, href: guides/installation.md }
      - { label: Examples, href: examples.md }
```

| Setting | Purpose |
|---|---|
| `title` | The large heading. The site's `name` if missing. |
| `description` | The text below it. The site's `description` if missing. |
| `announcement` | A small link above the heading, for news. |
| `actions` | Buttons. The first one is highlighted. |

Links are relative to the file they are in. A folder or page can set its own panel, which gives each part of a project its own introduction.
