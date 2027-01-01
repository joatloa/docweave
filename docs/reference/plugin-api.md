---
title: Plugin API
description: Everything that docweave/plugin offers, field by field.
icon: braces
---

This page is for looking things up. The [API reference](symbol:docweave/plugin) has the exact types. To learn how to write a plugin, start with [Plugins](../extending/plugins.md), which has a [diagram of the parts](../extending/plugins.md#what-a-plugin-is-made-of).

<Callout type="warning">
This contract is experimental and can change until Docweave 1.0.
</Callout>

```js
import { defineBlock, definePlugin, html, isHtml, raw } from "docweave/plugin";
```

A `?` marks a field that can be left out.

## Functions

| Function | Returns |
|---|---|
| `definePlugin(plugin)` | The plugin, unchanged. Gives TypeScript the exact types of its options |
| `defineBlock(block)` | The block, unchanged. Does the same for blocks |
| `` html`...` `` | HTML, with every value made safe |
| `raw(text)` | The text as HTML, **not** made safe |
| `isHtml(value)` | Whether a value came from `html` or `raw` |

`PLUGIN_API` is the version of the contract that this Docweave supports, which is `1`. Write the number in your plugin rather than this constant, so that a future version can tell what the plugin was made for.

## Plugin

| Field | Type | Purpose |
|---|---|---|
| `name` | text | Unique. The same as the package's name, if it is published |
| `api` | `1` | The contract version |
| `options?` | [options](#options) | Settings that a site can give |
| `setup({ options })` | function, may be `async` | Returns what the plugin adds |

`setup` returns an object with any of these:

| Field | Type |
|---|---|
| `blocks?` | A list of [blocks](#blocks) |
| `theme?` | One [theme](#theme) |
| `regions?` | Functions by [region](../extending/regions-and-hooks.md#regions) name |
| `hooks?` | Functions by [hook](#hooks) name |
| `languages?` | A list of [languages](#languages) |

## Options

An object of names and descriptions, for plugins and for blocks:

```js
options: {
  size: { kind: "text", values: ["small", "large"], required: true },
}
```

| Kind | Your code receives |
|---|---|
| `text` | Text. `values` limits it to a list |
| `url` | Text that is a safe link |
| `icon` | Text that can be an icon name |
| `number` | A number |
| `boolean` | `true` or `false` |
| `list` | A list of texts |

An option without `required: true` can be `undefined`.

## Blocks

| Field | Type | Purpose |
|---|---|---|
| `name` | text | `price-table` is `<PriceTable>` in Markdown |
| `render(context)` | function, may be `async` | Returns the block's HTML |
| `options?` | [options](#options) | What authors can set |
| `children?` | list of names | The only blocks allowed directly inside. `[]` allows no content |
| `parent?` | name | The only block it may be directly inside |
| `validate?(options)` | function | Returns a message if something is wrong |
| `text?(options)` | function | Returns extra words for search |
| `styles?` | [file](#files) | CSS, loaded where the block is used |
| `client?` | [file](#files) | [Browser code](../extending/blocks.md#interactive-blocks), loaded where the block is used |
| `replaces?` | `true` | Takes the place of a built-in block |

`render` receives:

| Field | Type |
|---|---|
| `options` | The checked options |
| `children` | HTML of everything inside |
| `childBlocks` | A list of `{ name, options, children }`. For text, `name` is `"markdown"` |
| `link(href)` | Text: the final address of a page or file |
| `icon(name)` | HTML |
| `heading(text, level, id?)` | Text: the heading's ID. `level` is `2` or `3`. `id` replaces the one made from the text |
| `uniqueId()` | Text that is unique on the page |
| `page` | [This page](#page-and-site) |
| `renderDefault()` | HTML of the built-in block that this one replaces |

## Regions

A function that receives this and returns HTML. It can't be `async`.

| Field | Type |
|---|---|
| `content` | HTML that is in the region so far |
| `page`, `site` | [This page and the site](#page-and-site) |
| `link(href)`, `icon(name)` | As in blocks |
| `example` | Only in `example-actions`: `{ title?, files, output?, symbols, playground? }`. Each file is `{ name?, language, code }` |

The [list of regions](../extending/regions-and-hooks.md#regions) says what each one holds.

## Hooks

All may be `async`.

| Hook | Receives | Returns a list of |
|---|---|---|
| `pages` | `{ site }`, without `pages` and `navigation` | `{ file, source }` |
| `validate` | `{ site, pages }` | `{ file, line?, message }` |
| `search` | `{ site, entries }` | `{ route, page, library?, id?, heading, symbol?, text }` |
| `files` | `{ site, pages }` | `{ path, contents }` |
| `done` | `{ folder, files }` | Nothing |

- In `pages`, `file` is a path inside the docs folder, and `source` is its text. For a library, write the path from the project: `packages/core/docs/changelog.md`.
- `validate` and `files` receive pages as `{ file, library?, route, title, description?, markdown?, text }`. `markdown` is the source of a Markdown page, and `text` its words without formatting. `validate` also gets unlisted pages, and `files` doesn't. Generated pages are in neither.
- In `search`, `page` is the page's title and `id` the heading's address. Text above the first heading has no `id`. `symbol` is the kind of API symbol that an entry is about. Every paragraph, table row or piece of code is a line of `text`, and an excerpt is part of one line.
- In `files`, `path` is inside the site and can't start with `_docweave/`. `contents` is text or a `Uint8Array`.
- In `done`, `folder` is a full path, and `files` are the paths inside it.

## Languages

A language reads packages for the [API reference](../writing/api-reference.md). It only says what the code says. Docweave chooses addresses, draws the pages, checks the links and leaves out what an audience may not see.

| Field | Type | Purpose |
|---|---|---|
| `name` | text | What authors write in `docweave.yaml` |
| `code` | text | What its code blocks are called, for colours |
| `kinds` | object | Its [kinds of symbols](symbol:SymbolKind), in the order readers see them |
| `options?` | [options](#options) | Settings for each package |
| `extract({ folder, options })` | function, may be `async` | Returns an [`ApiPackage`](symbol:ApiPackage). The message of an error is shown to the author |

```js
kinds: {
  module: { title: "Modules", shownAs: "module" },
  function: { title: "Functions", shownAs: "page" },
  method: { title: "Methods", shownAs: "member" },
}
```

`shownAs` is `module` for a folder with a list, `page` for a page of its own, `member` for a heading on the page of its owner, and `line` for only its signature there.

An [`ApiSymbol`](symbol:ApiSymbol) has an `id`, a `name` and a `kind`, and usually `signatures`, `docs` and `members`. Keep IDs the same between versions, because addresses and links are made from them. In a [`Signature`](symbol:Signature), names that lead somewhere are objects instead of text.

## Theme

| Field | Type |
|---|---|
| `settings?` | `{ colors?, fonts?, sizes? }`, with the same names as in [docweave.yaml](../extending/theme.md#settings) |
| `styles?` | A CSS [file](#files), loaded on every page |
| `files?` | A list of [files](#files) that the CSS uses, published beside it |

## Page and site

| `page` | Holds |
|---|---|
| `route` | The address, such as `/guides/auth` |
| `title` | The title |
| `description?` | The description |
| `template` | `doc`, `page` or `landing` |

| `site` | Holds |
|---|---|
| `name`, `description?`, `url?`, `repository?` | As in `docweave.yaml` |
| `pages` | Listed pages in reading order, as `{ route, title, description?, library? }` |
| `navigation` | Tabs, as `{ label, items }` |
| `libraries?` | [Libraries](../writing/libraries.md), as `{ name, description?, repository?, address, navigation }` |

An item in the navigation is a page, `{ route, label, icon? }`, or a folder, `{ title, icon?, route?, items }`. Only folders have `items`. A [group](../writing/files-and-folders.md#groups) has no `route`.

A missing value is absent, never present as `undefined`.

## Files

Write a file beside your plugin like this:

```js
new URL("./pricing.css", import.meta.url)
```

Two files of one plugin can't have the same name, even in different folders.

## Types

TypeScript users can import these too: `ApiPackage`, `ApiSymbol`, `BlockContext`, `BlockDefinition`, `BuildResult`, `ChildBlock`, `Contributions`, `Example`, `ExtractInput`, `FileUrl`, `FinishedPage`, `Hooks`, `Html`, `HtmlValue`, `LanguageDefinition`, `LibraryView`, `Navigation`, `NavigationItem`, `NewFile`, `NewPage`, `OptionSchema`, `OptionSchemas`, `OptionValues`, `PageHelpers`, `PageProblem`, `PageView`, `Plugin`, `RegionContext`, `RegionName`, `Regions`, `SearchEntry`, `Signature`, `SiteView`, `SymbolKind`, `SymbolReference`, `ThemeColor`, `ThemeDefinition` and `ThemeSettings`.
