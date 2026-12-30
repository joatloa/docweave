---
title: Files and folders
description: How the docs folder becomes addresses and navigation.
icon: folder-tree
---

A folder is a section. A file is a page. The path is the address.

```text
docs/
  index.md                 /
  faq.md                   /faq
  guides/
    layout.yaml            settings for this folder
    index.md               /guides
    auth.md                /guides/auth
    advanced/
      caching.md           /guides/advanced/caching
```

There is no list of pages to maintain. To add, move or remove a page, add, move or remove its file.

## Special files

| File | Purpose |
|---|---|
| `index.md` | The page at a folder's own address |
| `layout.yaml` | How a folder is [shown in the sidebar](../reference/layout-file.md), and defaults for its pages |
| `docweave.yaml` | [What the site is](../reference/docweave-file.md). It sits next to `docs`, not inside it |

A folder without an index still works. Its address shows a generated list of what is inside.

## Order

Pages and folders are sorted by file name. To change that, list names in the folder's `layout.yaml`:

```yaml title="docs/guides/layout.yaml"
order: [installation, "...", faq]
```

Names have no extension. `"..."` stands for everything you didn't list. Without it, those items go at the end, so a new page always appears.

## Groups

A folder in parentheses organises files without adding to the address:

```text
docs/
  (learn)/
    layout.yaml            title: Learn, tab: true
    tutorials/
      first-app.md         /tutorials/first-app
```

## Files that aren't pages

A name that starts with `_` is never a page. Use it for images, data and drafts:

```text
docs/
  guides/
    auth.md
    _images/
      login.png
  _drafts/
    idea.md
```

A file like this is published only if a page links to it or shows it. Files in `docs/_public` are the exception: they are always copied to the root of the site, which suits `robots.txt`.

## Tabs

The sidebar is the main navigation. Give a major area its own tab in the header with `tab: true`, in a folder's `layout.yaml` or in a page directly inside `docs`. Everything else shares one tab.

## Conflicts

Two files can't have the same address. These stop the build and name both files:

- `auth.md` and `auth.yaml`
- `auth.md` and a folder called `auth`. Move the page to `auth/index.md`.
- `(a)/auth.md` and `(b)/auth.md`
- `Auth.md` and `auth.md`, since many hosts ignore capitals
