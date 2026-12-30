---
title: docweave.yaml
description: What the site is, apart from its pages.
icon: settings
---

This file sits next to the `docs` folder. Every setting is optional. It can't list or order pages: that comes from [files and folders](../writing/files-and-folders.md).

| Setting | Purpose |
|---|---|
| `name` | The site's name. Taken from the project folder if missing. |
| `description` | A short summary of the project. |
| `url` | The site's public address. |
| `logo`, `favicon` | Images in the docs folder, such as `_assets/logo.svg`. |
| `theme` | [Colours, fonts and sizes](../extending/theme.md). |
| `plugins` | [Plugins](../extending/plugins.md) to use. |
| `animations` | [Animations](#animations) across the site. |
| `stylesheet` | Your own CSS file in the docs folder. |
| `repository` | Adds an icon that links to the source code. |
| `action` | A highlighted link at the end of the header. |
| `links` | Small links at the bottom of the introduction panel. |
| `social` | Icons that link to your accounts. |
| `docs` | The docs folder. The default is `docs`. |
| `out` | Where the site is written. The default is `dist`. The internal site adds `-internal` to it. |

## Links

```yaml
action: { label: Playground, href: https://example.com }
links:
  - { label: Changelog, href: changelog.md }
social:
  - { icon: discord, href: https://discord.gg/example }
  - { icon: x, href: https://x.com/example, label: X }
```

Paths in this file start from the docs folder.

## Icons

Use any name from [Lucide](https://lucide.dev/icons), such as `book-open`. For a company logo, add `brand:` before a name from [Simple Icons](https://simpleicons.org), such as `brand:rust`. Icons in `social` are always logos, so they don't need `brand:`. A name that doesn't exist stops the build.

## Animations

Small transitions are on by default. To turn all of them off:

```yaml
animations:
  enabled: false
```

This also stops motion in your own CSS and in plugins. Readers who ask their device for less motion never see animations, whatever this is set to.
