---
title: Custom blocks
description: Your own tags for Markdown, YAML and JSON pages.
icon: toy-brick
---

A block is a component that you write yourself. Use one for something that appears on several pages, such as a price, a team member or a chart. Blocks are part of a [plugin](./plugins.md).

## Your first block

<Steps>
  <Step title="Define it">
    A block needs a name and a `render` function, which returns its HTML:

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
  </Step>
  <Step title="Style it">
    `styles` is loaded only on pages that use the block. The [theme's properties](./theme.md#your-own-css) make it fit the site:

    ```css title="extensions/pricing.css"
    .price {
      padding: 16px;
      border: 1px solid var(--dw-color-border);
      border-radius: var(--dw-size-corners);
    }
    ```
  </Step>
  <Step title="Add the plugin to your site">
    ```yaml title="docweave.yaml"
    plugins:
      - ./extensions/pricing.js
    ```
  </Step>
  <Step title="Use it">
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
  </Step>
</Steps>

Names use lowercase letters, numbers and hyphens. A block called `price-table` is `<PriceTable>` in Markdown.

## How the parts fit together

<Diagram title="Which field of a block is used when. Strong outlines are fields that you write">

```mermaid
flowchart TB
  tag["A page with<br/><b>&lt;Price&gt;</b>"]
  subgraph check["1. Check the page"]
    direction LR
    place["<b>children</b>, <b>parent</b><br/>is it in the right place?"]:::yours
    options["<b>options</b><br/>are the values right?"]:::yours
    validate["<b>validate</b><br/>your own rules"]:::yours
    place ~~~ options --> validate
  end
  subgraph build["2. Draw the page"]
    direction LR
    render["<b>render</b><br/>the HTML"]:::yours
    text["<b>text</b><br/>extra words for search"]:::yours
    render ~~~ text
  end
  subgraph browser["3. Open it in a browser"]
    direction LR
    styles["<b>styles</b><br/>how it looks"]:::yours
    client["<b>client</b><br/>how it reacts"]:::yours
    styles ~~~ client
  end
  tag --> check --> build --> browser
```

</Diagram>

Only `name` and `render` are required. Steps 1 and 2 happen while the site is built, and step 3 on the reader's device.

## Options

| Kind | Value | In Markdown |
|---|---|---|
| `text` | Text, or one of `values` | `plan="pro"` |
| `number` | A number | `amount="5"` |
| `boolean` | Yes or no | `featured` |
| `list` | Texts | `tags="a, b"` |
| `url` | A link. Unsafe kinds are refused | `href="./page.md"` |
| `icon` | An [icon](../reference/docweave-file.md#icons) name | `icon="star"` |

Every kind accepts `required: true`. An option that isn't given is `undefined`, so choose a default in `render`: `options.plan ?? "free"`. Docweave converts and checks values before `render` runs, and reports mistakes with their file and line.

For other rules, add `validate` and return a message if something is wrong:

```js
validate: ({ amount }) => (amount < 0 ? "A price can't be negative" : undefined),
```

Don't call an option `type`, `contents` or `text`. In YAML and JSON pages, those already have a meaning.

## Content

`children` is everything between the tags, ready to place in your HTML. To limit what can go inside, or where the block can be used:

```js
defineBlock({ name: "plans", children: ["plan"], render: /* ... */ });
defineBlock({ name: "plan", parent: "plans", render: /* ... */ });
```

- `children` on the definition lists the blocks allowed directly inside. `"markdown"` stands for text, and an empty list allows nothing.
- `parent` names the only block that this one can be directly inside.
- `childBlocks`, in `render`, gives the blocks inside one by one, each with its `name`, `options` and `children`. The built-in tabs use it to draw buttons and panels separately.

## Drawing

`render` runs while the site is built, not in the reader's browser. Besides `options` and `children`, it receives:

| Helper | Use |
|---|---|
| `link(href)` | Links to pages and files. The build checks them. |
| `icon(name)` | Draws an icon. |
| `heading(text, level)` | Adds a heading of level 2 or 3 to "On this page" and search. Returns its ID. |
| `uniqueId()` | An ID for labels and controls. |
| `childBlocks` | The blocks inside, one by one. |
| `page` | The page's address, title, description and template. |
| `renderDefault()` | The original, when you [replace a built-in block](#replace-a-built-in-block). |

Always pass links through `link`, so that they work in a subfolder and broken ones are found:

```js
render: ({ options, link, icon, heading }) => html`
  <h2 id="${heading(options.title, 2)}">${options.title}</h2>
  <a href="${link(options.href)}">${icon("arrow-right")} Read more</a>`,
```

`render` may be `async`, for example to read a file.

The content of a block is always searchable. Add `text(options)` if an option holds words worth finding, such as a title:

```js
text: ({ title }) => title,
```

## Interactive blocks

To react to clicks or draw in the browser, point `client` at a second file:

```js title="extensions/counter.js"
defineBlock({
  name: "counter",
  options: { start: { kind: "number", required: true } },
  render: ({ options }) => html`<button type="button">${options.start}</button>`,
  client: new URL("./counter.client.ts", import.meta.url),
});
```

Its default export is called once for each use of the block, with the block's element and options:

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

- **Write ordinary TypeScript, JavaScript or JSX,** and import any package you have installed. Docweave bundles it.
- **Readers download it only on pages that use the block,** and code that several blocks share is downloaded once.
- **For something large,** use `await import("...")` at the moment it is needed.
- **The HTML from `render` is what readers see first,** and all they see if the code fails. It should make sense by itself.
- **Options are visible to readers** in the page's source.

CSS can't be imported in browser code. Use `styles`.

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

The shared component is read by Node too, so write it without JSX, or build it first. Vue and Svelte files need their own compiler, so build those before giving them to Docweave.

## Replace a built-in block

Use the built-in name and set `replaces`. The original options stay and you can add more. `renderDefault()` draws the original:

```js
defineBlock({
  name: "callout",
  replaces: true,
  render: ({ renderDefault }) => html`<div class="my-callout">${renderDefault()}</div>`,
});
```

Every existing page then uses your version. The names are `callout`, `tabs`, `tab`, `cards`, `card`, `steps`, `step`, `button` and `example`. Blocks from other plugins can't be replaced.

The [plugin API](../reference/plugin-api.md#blocks) has the complete list of fields.
