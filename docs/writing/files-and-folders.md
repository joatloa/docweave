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

There is no list of pages to maintain. To add, move or remove a page, add, move or remove its file. When you move one, its address changes too, and the next check lists every link that needs updating.

## Name your files

Pages end in `.md`, `.yaml` or `.json`. Names are used in the address exactly as you write them, so prefer lowercase letters with hyphens: `first-steps.md` becomes `/first-steps`.

Spaces and capitals work, but Docweave warns you, because such addresses are harder to share. It also warns about pages more than four folders deep.

Without a `title`, a page is named after its file: `first-steps.md` is shown as "First steps". Folders work the same way.

## Special files

| File | Purpose |
|---|---|
| `index.md` | The page at a folder's own address |
| `layout.yaml` | How a folder is [shown in the sidebar](../reference/layout-file.md), and defaults for its pages |
| `docweave.yaml` | [What the site is](../reference/docweave-file.md). It sits next to `docs`, not inside it |

An index is optional. The address of a folder without one shows a generated list of what is inside.

## Order

Pages and folders are sorted together by name. Numbers are sorted by value, so `step-2` comes before `step-10`. To change the order, list names in the folder's `layout.yaml`:

```yaml title="docs/guides/layout.yaml"
order: [installation, "...", faq]
```

- Write names without an extension or slash: `installation`, not `installation.md`.
- `"..."` stands for everything you didn't list. Keep the quotes.
- Without `"..."`, those items go at the end, so a new page always appears.
- The index is always first, so don't list it.
- A name that doesn't exist stops the build. This is how you notice a renamed file.

## Tabs

The sidebar is the main navigation. Tabs in the header split a larger site into areas, each with its own sidebar.

Give a major area its own tab with `tab: true`, either in the `layout.yaml` of a folder directly inside `docs`, or in the settings of a page directly inside `docs`:

```yaml title="docs/reference/layout.yaml"
title: Reference
tab: true
```

The homepage always has a tab. Everything without its own shares one, called "Docs". To rename it, set `title` in `docs/layout.yaml`.

Most small sites need no tabs of their own. Add one when a section has a different purpose, such as reference pages beside guides.

## Groups

A folder in parentheses organises files without adding to the address:

```text
docs/
  (learn)/
    layout.yaml            title: Learn, tab: true
    tutorials/
      first-app.md         /tutorials/first-app
```

Use one to collect several folders under a tab while keeping short addresses. In `order`, write its name with the parentheses: `"(learn)"`. A group has no address, so it can't have an index.

## Files that aren't pages

A file or folder whose name starts with `_` is never a page. Use this for images, data and drafts:

```text
docs/
  guides/
    auth.md
    _images/
      login.png
  _drafts/
    idea.md
```

A file like this is published only if a page links to it or shows it, so a forgotten draft stays private. Names that start with `.` are ignored.

### Files to publish as they are

Everything in `docs/_public` is copied to the root of the site. `docs/_public/robots.txt` becomes `/robots.txt`. Use it for files that no page links to, such as a domain verification file, or a font that your [stylesheet](../extending/theme.md#use-your-own-font) needs.

## Conflicts

Two files can't have the same address. These stop the build and name both files:

- `auth.md` and `auth.yaml`
- `auth.md` and a folder called `auth`. Move the page to `auth/index.md`.
- `(a)/auth.md` and `(b)/auth.md`
- `Auth.md` and `auth.md`, since many hosts ignore capitals

Some names are refused, so that they stay clear or can gain a meaning later:

| Name | Instead |
|---|---|
| `page.yml` | `page.yaml` |
| `layout.json` | `layout.yaml` |
| A page or folder that starts with `[` or `@` | Another name |
| A folder called `index` | Another name |

## Example: a typical library

```text
docs/
  index.md                 what the library is
  layout.yaml              order: [getting-started, guides, reference]
  getting-started/
    installation.md
    first-steps.md
  guides/
    authentication.md
    deployment.md
  reference/
    layout.yaml            tab: true
    configuration.md
    errors.md
  _assets/
    logo.svg
```

Start smaller than this. One `index.md` is a complete site, and you can add folders when a section grows.
