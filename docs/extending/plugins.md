---
title: Plugins
description: Add your own blocks, page parts and build steps.
icon: plug
---

<Callout type="warning">
Plugins are experimental. The contract can change until Docweave 1.0.
</Callout>

A plugin is a JavaScript file with a default export. List it in `docweave.yaml`:

```yaml title="docweave.yaml"
plugins:
  - ./extensions/pricing.js
  - docweave-example-package
  - use: ./extensions/banner.js
    options: { message: Version 2 is out }
```

A name that starts with `./` is a file in your project. Anything else is an npm package that you have installed. Both work the same way, so sharing a plugin means publishing the file.

## Write one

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

`setup` receives the options and returns what the plugin adds:

| Part | Adds |
|---|---|
| `blocks` | [Content blocks](./blocks.md) |
| `theme` | [Theme settings](./theme.md), CSS and fonts |
| `regions` | [Parts of the page](./regions-and-hooks.md#regions) around the content |
| `hooks` | [Steps in the build](./regions-and-hooks.md#hooks) |

## Good to know

- **See what is active.** `docweave plugins` lists your plugins and what each one adds.
- **Options are checked.** A missing or misspelled option is reported with its line.
- **`html` escapes every value.** Use `raw` only for HTML that you trust.
- **Order matters for regions and hooks.** Plugins run in the order they are listed.
- **Two plugins can't define the same block.** That is an error, not a race.
- **Plugins run on your computer** with your permissions while the site is built, like any npm package. Install only ones you trust.
- **Private pages stay private.** A plugin is never given pages that a build leaves out.

`docweave dev` reloads a plugin when you edit it or anything in its folder.

## TypeScript

Browser code can always be TypeScript. The plugin itself can be too, with Node 22.18 or newer, which runs TypeScript directly. For types, install `docweave` as a development dependency.

## Publish one

Call the package `docweave-` and a name, and use the same name in `definePlugin`:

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

Publish your source files as they are. There is no build step: Docweave bundles browser code when it builds a site. You don't need to list `docweave` as a dependency, because plugins always use the copy that runs them.

This is the real [diagram plugin](https://github.com/joatloa/docweave/tree/main/extensions/diagram), which draws the picture in [Regions and hooks](./regions-and-hooks.md#hooks). It is a good starting point. `api` is the version of the plugin contract. It changes only when existing plugins would stop working.
