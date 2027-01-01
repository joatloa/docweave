---
title: Plugins
description: Add your own blocks, page parts and build steps.
icon: plug
---

<Callout type="warning">
Plugins are experimental. The contract can change until Docweave 1.0.
</Callout>

A plugin is a small JavaScript file that adds something to your site. You need one only for what settings can't do:

| I want to | Use |
|---|---|
| Change colours, fonts or sizes | [Theme settings](./theme.md), no plugin |
| Add my own tag, such as `<Price>` | [A block](./blocks.md) |
| Add a footer, banner or analytics script | [A region](./regions-and-hooks.md#regions) |
| Make pages from other files, or add my own checks | [A hook](./regions-and-hooks.md#hooks) |
| Share a look between sites | [A theme](./theme.md#theme-packages) |

## Use one

List plugins in `docweave.yaml`:

```yaml title="docweave.yaml"
plugins:
  - ./extensions/pricing.js
  - docweave-example-package
  - use: ./extensions/banner.js
    options: { message: Version 2 is out }
```

A name that starts with `./` or `../` is a file, relative to `docweave.yaml`. Anything else is an npm package that you have installed, for example with `npm install --save-dev docweave-example-package`. Both work the same way.

To see what is active, run `npx docweave plugins`. It lists your plugins and what each one adds.

<Callout type="danger" title="Install only plugins you trust">
Plugins run on your computer with your permissions while the site is built, like any npm package.
</Callout>

## What a plugin is made of

<Diagram title="The parts of a plugin. Strong outlines are what the plugin's author writes">

```mermaid
flowchart TB
  subgraph site["docweave.yaml"]
    use["<b>use</b><br/>which plugin"]
    values["<b>options</b><br/>the site's values"]
  end
  subgraph plugin["definePlugin"]
    id["<b>name</b>, <b>api</b><br/>what it is"]:::yours
    schema["<b>options</b><br/>allowed values"]:::yours
    setup["<b>setup</b><br/>returns the parts"]:::yours
  end
  subgraph parts[" "]
    blocks["<b>blocks</b><br/>new tags"]:::yours
    theme["<b>theme</b><br/>the look"]:::yours
    regions["<b>regions</b><br/>page parts"]:::yours
    hooks["<b>hooks</b><br/>build steps"]:::yours
    languages["<b>languages</b><br/>API reference"]:::yours
  end
  use --> id
  values -->|checked by| schema
  schema --> setup
  setup --> blocks & theme & regions & hooks & languages
```

</Diagram>

The site chooses a plugin and gives it values. The plugin says which values it accepts, and `setup` turns them into the parts it adds. Every part is optional, and most plugins have only one.

## Write one

This plugin adds a message to the top of every page:

```js title="extensions/banner.js"
import { definePlugin, html } from "docweave/plugin";

export default definePlugin({
  name: "banner",
  api: 1,
  options: { message: { kind: "text", required: true } },
  setup: ({ options }) => ({
    regions: {
      "content-top": ({ content }) => html`${content}<p>${options.message}</p>`,
    },
  }),
});
```

| Part | Purpose |
|---|---|
| `name` | A unique name in lowercase letters, numbers and hyphens |
| `api` | The version of the plugin contract, which is `1` |
| `options` | The settings that a site can give it. Optional. They have the same [kinds](./blocks.md#options) as those of blocks |
| `setup` | Receives the options and returns what the plugin adds. It may be `async` |

`setup` returns an object with any of these:

| Part | Adds |
|---|---|
| `blocks` | [Content blocks](./blocks.md), each with [fields of its own](./blocks.md#how-the-parts-fit-together) |
| `theme` | [Theme settings](./theme.md#theme-packages), CSS and fonts |
| `regions` | [Parts of the page](./regions-and-hooks.md#regions) around the content |
| `hooks` | [Steps in the build](./regions-and-hooks.md#hooks) |
| `languages` | [Languages](../reference/plugin-api.md#languages) for the API reference |

While `docweave dev` runs, it reloads a plugin when you edit it or anything in its folder. The [plugin API](../reference/plugin-api.md) lists everything that plugins can use.

### Writing HTML

Write HTML with `` html`...` ``. It makes every value you insert safe, so text such as `<b>` is shown and not run. Lists are joined, and `false`, `null` and `undefined` add nothing, which is useful for optional parts:

```js
html`<ul>${items.map((item) => html`<li>${item}</li>`)}</ul>${note && html`<p>${note}</p>`}`;
```

- Always put quotes around attributes: `` html`<a href="${link(page)}">` ``.
- `raw(text)` inserts HTML without making it safe. Use it only for HTML that you trust.

### TypeScript

Browser code can always be TypeScript. The plugin itself can be too, with Node 22.18 or newer, which runs TypeScript directly. For types, install `docweave` as a development dependency.

## Good to know

- **Options are checked.** A missing or misspelled option is reported with its line.
- **Order matters for regions and hooks.** Plugins run in the order they are listed.
- **Two plugins can't define the same block or both be themes.** That is an error, so nothing wins by accident.
- **Mistakes name the plugin.** If it fails, the site isn't built.
- **Private pages stay private.** A plugin is never given pages that a build leaves out.

## Publish one

Any plugin file can become an npm package. Call it `docweave-` and a name, and use the same name in `definePlugin`:

```json title="package.json"
{
  "name": "docweave-diagram",
  "version": "1.0.0",
  "type": "module",
  "exports": "./index.js",
  "files": ["index.js", "diagram.client.ts", "diagram.css"],
  "dependencies": { "mermaid": "^13.0.0" }
}
```

- **There is no build step.** Publish your source files, and Docweave bundles browser code when it builds a site. The plugin file itself must be JavaScript.
- **List every file** in `files`, including CSS and browser code.
- **Don't list `docweave` as a dependency.** Plugins always use the copy that runs them.

`api` changes only when existing plugins would stop working.

## Real examples

These are in Docweave's repository, and this site uses all of them:

- [Diagram](https://github.com/joatloa/docweave/tree/main/extensions/diagram) draws the flowcharts in these docs, such as [the one above](#what-a-plugin-is-made-of). It has browser code and an npm dependency.
- [Theme preview](https://github.com/joatloa/docweave/tree/main/extensions/theme-preview) shows the colours on the [theme page](./theme.md). It is a good first one to read.
- [Page map](https://github.com/joatloa/docweave/tree/main/extensions/page-map) draws the [map of regions](./regions-and-hooks.md#regions). It is only HTML and CSS, with no browser code.
