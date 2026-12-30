---
title: Theme
description: Change colours, fonts and sizes without writing code.
icon: swatch-book
---

Most changes need only a few settings:

```yaml title="docweave.yaml"
theme:
  colors:
    accent: "#5b5bd6"
    background: { light: "#ffffff", dark: "#0b0b0f" }
  fonts:
    body: Inter
  sizes:
    corners: 8px
```

A colour is one value, or a `light` and a `dark` one.

<ThemePreview title="The current theme. Try your own" colors="background, surface, raised, text, muted, border, accent, info, warning, danger, success" />

## Settings

| Group | Settings |
|---|---|
| `colors` | `background`, `surface`, `raised`, `text`, `muted`, `border`, `accent`, `info`, `warning`, `danger`, `success` |
| `fonts` | `body`, `code` |
| `sizes` | `text`, `space` (between blocks), `corners`, `borders`, `content` (its width), `sidebar` |

A font must be on the reader's device, or loaded by your stylesheet with `@font-face`.

## Your own CSS

For anything else, add a stylesheet:

```yaml title="docweave.yaml"
stylesheet: _assets/site.css
```

Your rules always win over the theme's, so simple selectors are enough. Every setting is also a CSS property that you can use and change, named after its group:

```css title="docs/_assets/site.css"
.pricing {
  border: 1px solid var(--dw-color-border);
  border-radius: var(--dw-size-corners);
  font-family: var(--dw-font-code);
  transition: color var(--dw-fast) var(--dw-ease);
}
```

`--dw-fast`, `--dw-normal` and `--dw-ease` are the timings of the site's own animations.

Class names that start with `dw-` are internal and can change in any version. To change the parts of a page, use [regions](./regions-and-hooks.md) or [replace a block](./blocks.md#replace-a-built-in-block).

## Theme packages

A plugin can supply the same settings along with its own CSS and fonts. A site can use one theme plugin. Your settings and stylesheet win over it.
