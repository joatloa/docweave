---
title: Theme
description: Change colours, fonts and sizes, with or without CSS.
icon: swatch-book
---

There are three ways to change how a site looks. Start with the first, and go on only if you need to:

1. **[Settings](#settings)** for colours, fonts and sizes. No CSS needed.
2. **[Your own CSS](#your-own-css)** for anything else about the look.
3. **[Plugins](./plugins.md)** to change what is on the page, or to share a theme.

<Diagram title="Each one wins over those before it. Strong outlines are yours">

```mermaid
flowchart LR
  base["Docweave's<br/>defaults"] --> plugin["Theme plugin"]
  plugin --> settings["<b>theme</b><br/>in docweave.yaml"]:::yours
  settings --> css["<b>stylesheet</b><br/>your own CSS"]:::yours
```

</Diagram>

Most sites need only a few settings:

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

Keep the quotes around colours. In YAML, `#` without quotes starts a comment.

<ThemePreview title="The current theme. Try your own" colors="background, surface, raised, text, muted, border, accent, info, warning, danger, success" />

## Settings

### Colours

A colour is one value, or a `light` and a `dark` one. One value is used for both, so check it in each. Any CSS colour works, such as `"#5b5bd6"`, `rebeccapurple` or `rgb(91 91 214)`.

| Name | Used for | Light | Dark |
|---|---|---|---|
| `background` | The page | `#fff` | `#000` |
| `surface` | Areas set slightly apart | `#fafafa` | `#0a0a0a` |
| `raised` | Areas that stand out more | `#f2f2f2` | `#171717` |
| `text` | Text | `#171717` | `#ededed` |
| `muted` | Less important text | `#666` | `#999` |
| `border` | Lines and borders | `#e5e5e5` | `#212121` |
| `accent` | Focus and the current tab | As `text` | As `text` |
| `info` | Info callouts | `#3b82f6` | `#3b82f6` |
| `warning` | Warnings | `#d97706` | `#d97706` |
| `danger` | Danger callouts | `#ef4444` | `#ef4444` |
| `success` | Success callouts | `#16a34a` | `#16a34a` |

Make sure that text is easy to read on its background, in light and in dark.

### Fonts

| Name | Used for | Default |
|---|---|---|
| `body` | Text and headings | Geist |
| `code` | Code and small labels | Geist Mono |

Naming a font doesn't load it. It must be on the reader's device, or [loaded by your stylesheet](#use-your-own-font). If it isn't there, a plain font is used.

### Sizes

| Name | Sets | Default |
|---|---|---|
| `text` | The size of text | `16px` |
| `space` | The space between blocks | `24px` |
| `corners` | How round corners are | `0px` |
| `borders` | How thick lines are | `1px` |
| `content` | The width of the content | `786px` |
| `sidebar` | The width of the sidebar | `300px` |

Use `px`, `rem`, `em`, `ch`, `vw` or `%`.

## Your own CSS

Put a stylesheet in your docs folder and name it in `docweave.yaml`:

```yaml title="docweave.yaml"
stylesheet: _assets/site.css
```

Your rules always win over the theme's, so simple selectors are enough. Every setting is also a CSS property that you can use and change, named after its group:

| Settings | Properties |
|---|---|
| `colors` | `--dw-color-accent`, `--dw-color-text` and so on |
| `fonts` | `--dw-font-body`, `--dw-font-code` |
| `sizes` | `--dw-size-corners`, `--dw-size-space` and so on |
| None, only in CSS | `--dw-fast`, `--dw-normal` and `--dw-ease`, the timings of the site's animations |

```css title="docs/_assets/site.css"
.pricing {
  border: 1px solid var(--dw-color-border);
  border-radius: var(--dw-size-corners);
  font-family: var(--dw-font-code);
  transition: color var(--dw-fast) var(--dw-ease);
}
```

<Callout type="warning">
Class names that start with `dw-` are internal and can change in any version. To change the parts of a page, use [regions](./regions-and-hooks.md) or [replace a block](./blocks.md#replace-a-built-in-block).
</Callout>

### Use your own font

Docweave doesn't look inside your CSS for files, so put the font in `docs/_public`, which is always published:

```text
docs/
  _assets/site.css
  _public/fonts/inter.woff2      published as /fonts/inter.woff2
```

```css title="docs/_assets/site.css"
@font-face {
  font-family: "Inter";
  src: url("../fonts/inter.woff2") format("woff2");
  font-weight: 100 900;
  font-display: swap;
}
```

Then set `body: Inter` under `fonts`. The address is relative to the published stylesheet, `/_assets/site.css`. Images that your CSS uses work the same way.

## Animations

Turn all of them off with [`animations`](../reference/docweave-file.md#animations).

## Theme packages

A [plugin](./plugins.md) can supply the same settings along with its own CSS and fonts, to share one look between several sites:

```js title="extensions/brand.js"
import { definePlugin } from "docweave/plugin";

export default definePlugin({
  name: "brand",
  api: 1,
  setup: () => ({
    theme: {
      settings: { colors: { accent: "#5b5bd6" }, fonts: { body: "Inter" } },
      styles: new URL("./brand.css", import.meta.url),
      files: [new URL("./inter.woff2", import.meta.url)],
    },
  }),
});
```

`files` are published in the same folder as the CSS, which can use `url("./inter.woff2")`.

A site can use one theme plugin. Your own settings and stylesheet win over it.
