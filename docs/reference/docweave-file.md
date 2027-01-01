---
title: docweave.yaml
description: What the site is, apart from its pages.
icon: settings
---

This file sits next to the `docs` folder. Every setting is optional, and so is the file. It can't list or order pages: that comes from [files and folders](../writing/files-and-folders.md).

## A complete example

```yaml title="docweave.yaml"
name: My library
description: A small runtime for reliable services.
url: https://example.github.io/my-library
repository: https://github.com/example/my-library

logo: _assets/logo.svg
favicon: _assets/favicon.svg
theme:
  colors:
    accent: "#5b5bd6"

action: { label: Playground, href: https://example.com }
links:
  - { label: Changelog, href: changelog.md }
social:
  - { icon: discord, href: https://discord.gg/example }
```

Most sites need only the first few lines. A misspelled setting stops the build and shows its line.

## Where settings appear

<PageMap title="What you see on a page, and the setting behind it" show="settings" />

The title, order and icons of pages come from the [pages](../writing/pages.md#settings) and [`layout.yaml`](./layout-file.md), not from this file. `links` are in the introduction panel of `landing` pages.

## Settings

### About the site

| Setting | Purpose |
|---|---|
| `name` | The site's name. Taken from the project folder if missing. |
| `description` | A short summary of the project, for the homepage, search engines and `llms.txt`. |
| `url` | The site's [public address](../getting-started/publishing.md#set-your-address). It starts with `https://`. |
| `repository` | The address of the source code. Adds an icon that links to it. |
| `edit` | Where files can be edited. Adds ["Edit this page"](#edit-links) to every page. |

### Appearance

| Setting | Purpose |
|---|---|
| `logo` | An image beside the name in the header. It is shown 20 pixels high. |
| `favicon` | The small image on the browser's tab. |
| `theme` | [Colours, fonts and sizes](../extending/theme.md). |
| `stylesheet` | [Your own CSS file](../extending/theme.md#your-own-css). |
| `animations` | [Animations](#animations) across the site. |

### Links

| Setting | Purpose |
|---|---|
| `action` | A highlighted link at the end of the header. |
| `links` | Small links at the bottom of the introduction panel, and in the menu on small screens. |
| `social` | Icons that link to your accounts. |

### Contents

| Setting | Purpose |
|---|---|
| `libraries` | [Libraries](../writing/libraries.md) that share this site. |
| `reference` | An [API reference](../writing/api-reference.md) made from your code. |

### Building

| Setting | Purpose |
|---|---|
| `plugins` | [Plugins](../extending/plugins.md) to use. |
| `docs` | The docs folder. The default is `docs`. |
| `out` | Where the site is written. The default is `dist`. The [internal site](../writing/internal-docs.md) adds `-internal` to it. |

## Paths

`logo`, `favicon`, `stylesheet` and the links above start from the docs folder: `_assets/logo.svg` is `docs/_assets/logo.svg`. Paths in `plugins`, `docs` and `out` start from the folder of `docweave.yaml`.

## Links

```yaml
action: { label: Playground, href: https://example.com }
links:
  - { label: Changelog, href: changelog.md }
social:
  - { icon: discord, href: https://discord.gg/example }
  - { icon: x, href: https://x.com/example, label: X }
```

Every link needs a `label` and an `href`, which is a web address or a file in the docs folder. In `social`, `icon` replaces the label, because only the icon is shown. Its `label` is what screen readers say, and is taken from the icon if missing.

## Edit links

```yaml
edit: https://github.com/example/my-library/edit/main
```

The path of a page's file is added to this address, starting from the folder of `docweave.yaml`. So it works with any code host: for GitLab, use `https://gitlab.com/example/my-library/-/edit/main`. If the project is in a subfolder of its repository, add that folder at the end. Pages that no file exists for, such as those of an API reference, have no link.

## Icons

Use any name from [Lucide](https://lucide.dev/icons), such as `book-open`. For a company logo, add `brand:` before a name from [Simple Icons](https://simpleicons.org), such as `brand:rust`. Icons in `social` are always logos, so they don't need `brand:`. A name that doesn't exist stops the build.

The same names work for pages, folders, cards, tabs and plugins.

## Animations

Small transitions are on by default. To turn all of them off:

```yaml
animations:
  enabled: false
```

This also stops motion in your own CSS and in plugins. Readers who ask their device for less motion never see animations, whatever this is set to.
