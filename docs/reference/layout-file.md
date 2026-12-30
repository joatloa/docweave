---
title: layout.yaml
description: How one folder is presented, and defaults for the pages below it.
icon: panel-left
---

Any folder inside `docs` can have a `layout.yaml`. Every setting is optional.

```yaml title="docs/guides/layout.yaml"
title: Guides
icon: book-open
order: [installation, "...", faq]
defaults:
  template: doc
```

## This folder

These settings are about the folder itself and are never inherited.

| Setting | Purpose |
|---|---|
| `title` | The section's name. Taken from the folder name if missing. |
| `icon` | An [icon](./docweave-file.md#icons) beside the name. |
| `order` | The [order](../writing/files-and-folders.md#order) of pages and folders. |
| `tab` | `true` gives a folder directly inside `docs` its own header tab. |

In `docs/layout.yaml`, `title` names the tab that everything without its own tab shares. It is "Docs" by default.

## Defaults

Everything under `defaults` applies to all pages below, at any depth.

| Setting | Purpose |
|---|---|
| `template` | The page [template](../writing/pages.md#settings). |
| `visibility` | Who can [see the pages](../writing/pages.md#visibility). |
| `hero` | The introduction panel. |

A page's own setting wins, then the nearest folder's. A value replaces the inherited one completely. The exception is `visibility`, where the strictest value wins, so a page can't escape a private folder by accident.

## Introduction panel

The panel stays beside every page that uses the `landing` template:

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

Links are relative to the `layout.yaml` they are in. Without a `hero`, the panel shows the site's name and description. A folder can set its own, which gives each library in a project its own introduction.
