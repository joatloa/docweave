---
title: Custom blocks
description: Your own tags for Markdown, YAML and JSON pages.
icon: toy-brick
---

A block needs a name and a `render` function:

```js title="extensions/pricing.js"
import { defineBlock, definePlugin, html } from "docweave/plugin";

const price = defineBlock({
  name: "price",
  options: {
    amount: { kind: "number", required: true },
    plan: { kind: "text", values: ["free", "pro"] },
  },
  render: ({ options, children }) => html`
    <div class="price"><strong>${options.amount}</strong> ${children}</div>`,
  styles: new URL("./pricing.css", import.meta.url),
});

export default definePlugin({
  name: "pricing",
  api: 1,
  setup: () => ({ blocks: [price] }),
});
```

It works in every page format:

```md
<Price amount="5" plan="pro">For small teams.</Price>
```

```yaml
- type: price
  amount: 5
  plan: pro
  text: For small teams.
```

The [theme page](./theme.md) shows a real one. Its [source](https://github.com/joatloa/docweave/tree/main/extensions/theme-preview) is in Docweave's repository.

## Options

| Kind | Value | In Markdown |
|---|---|---|
| `text` | Text, or one of `values` | `plan="pro"` |
| `number` | A number | `amount="5"` |
| `boolean` | Yes or no | `featured` |
| `list` | Texts | `tags="a, b"` |
| `url` | A link. Unsafe kinds are refused | `href="./page.md"` |
| `icon` | An [icon](../reference/docweave-file.md#icons) name | `icon="star"` |

For other rules, add `validate(options)` and return a message if something is wrong. `children` and `parent` limit which blocks can go inside which.

## Drawing

`render` runs while the site is built. Besides `options` and `children`, it receives:

| Helper | Use |
|---|---|
| `link(href)` | Links to pages and files. The build checks them. |
| `icon(name)` | Draws an icon. |
| `heading(text, level)` | Adds a heading to "On this page". Returns its ID. |
| `uniqueId()` | An ID for labels and controls. |
| `childBlocks` | The blocks inside, one by one. |
| `page` | The page's address, title and description. |

The content of a block is always searchable. Add `text(options)` if an option holds words worth finding, such as a title.

`styles` is loaded only on pages that use the block.

## Interactive blocks

Point `client` at a file with a default export. It is called with the block's element and options:

```ts title="extensions/counter.client.ts"
import confetti from "canvas-confetti";

export default function start(element: HTMLElement, options: { start: number }) {
  const button = element.querySelector("button")!;
  let count = options.start;
  button.addEventListener("click", () => {
    button.textContent = String(++count);
    if (count === 10) confetti();
  });
}
```

Write ordinary TypeScript, JavaScript or JSX, and import any package you have installed. Docweave bundles it. Readers download it only on pages that use the block, and code that several blocks share is downloaded once. For something large, use `await import("...")` at the moment it is needed.

The HTML from `render` is what readers see first, so it should make sense by itself.

## React, Vue, Svelte and others

No framework is needed or preferred. To use one, draw to HTML in `render` with the framework's server function, and take over in `client`. With React:

```js title="extensions/chart.js"
render: ({ options }) => raw(renderToString(createElement(Chart, options))),
```

```tsx title="extensions/chart.client.tsx"
import { hydrateRoot } from "react-dom/client";
import { Chart } from "./chart-component.js";

export default (element, options) => hydrateRoot(element, <Chart {...options} />);
```

The shared component is read by Node too, so write it without JSX, or build it first. `render` may return a promise, for frameworks that draw asynchronously. Vue and Svelte files need their own compiler, so build those before giving them to Docweave.

## Replace a built-in block

Use the built-in name and set `replaces`. The original options stay, and `renderDefault()` draws the original:

```js
defineBlock({
  name: "callout",
  replaces: true,
  render: ({ renderDefault }) => html`<div class="my-callout">${renderDefault()}</div>`,
});
```
