---
title: Troubleshooting
description: What the messages mean, and answers to common questions.
icon: life-buoy
---

Docweave stops a build when something is wrong, so your readers never see it. Each message names the file and, where possible, the line. Fix the first one and run it again: one mistake can cause several messages.

## Messages

### Links and images

| Message | What to do |
|---|---|
| `Link to /x, which is not a page on this site` | Check the spelling and the path. The page may have moved, or may be internal or private, so that this build leaves it out |
| `Link to /x#y, but that page has no such heading` | The heading was renamed. See [how headings are named](../writing/pages.md#links-to-headings) |
| `Missing file: x` | Check the image's path and capitals. It is relative to the page |
| `Link to a file outside the docs folder` | Move the file into `docs`, or link to it on your code host |
| `This link type isn't allowed` | Use a page, or an address that starts with `https:`, `http:`, `mailto:` or `tel:` |

### API reference

| Message | What to do |
|---|---|
| `There is no API symbol called "x"` | Check the spelling and capitals. It may be internal, or not exported |
| `"x" can be several API symbols` | Use one of the full names in the message |
| `No plugin reads "x"` | Install the language's plugin and add it to `plugins` |
| `x doesn't exist. Build the package first` | Run your package's build, or set [`entries`](../writing/api-reference.md#typescript-options) to its source files |
| `… is read with the "nightly" toolchain` | Run the command in the message |
| `This Rust writes version … of rustdoc's format` | Follow the advice in the message. See [Rust options](../writing/api-reference.md#rust-options) |

### Settings

| Message | What to do |
|---|---|
| `Unknown setting "x"` | Check the spelling, and that the setting belongs in this file |
| `"x" applies to the whole site` | Move it from the library's `docweave.yaml` to the project's |
| `"x" goes under "defaults"` | Move it below `defaults:` in `layout.yaml`, and indent it |
| `"title" must be text` | YAML read a number or date. Add quotes: `title: "2.0"` |
| `"accent" must be a colour` | Add quotes. Without them, `#` starts a comment |
| `"x" is not a page or folder here` | A name in `order` doesn't exist. Was the file renamed? |
| `There is no icon called "x"` | Look the name up on [Lucide](https://lucide.dev/icons). Company logos need `brand:` |
| `"tab" only works for …` | A tab must be directly in `docs`. For a folder's index, set it in the folder's `layout.yaml` |

A message about YAML itself usually means wrong indentation, a missing space after a colon, or a value with a colon that needs quotes. Use spaces, never tabs.

### Components

| Message | What to do |
|---|---|
| `Unknown component "x"` | Check the spelling. If a plugin adds it, list the plugin in `docweave.yaml` |
| `Can't read this tag` | Write options as `name="value"`. `{...}` doesn't work |
| `<X> is never closed` | Add `</X>`, or end the tag with `/>` if it has no content |
| `</X> has no matching <X>` | Tags are closed in the wrong order, or the opening tag isn't at the start of a line |
| `"x" can only contain "y"` | For example, `Tabs` holds only `Tab`. Move other content outside |
| `"x" must be directly inside "y"` | For example, put `Card` in `Cards` |
| `"x" needs "y"` | Add the missing option |

### Files

| Message | What to do |
|---|---|
| `… share the address /x` | Rename one, or follow the advice in the message. See [conflicts](../writing/files-and-folders.md#conflicts) |
| `This page has no contents` | Add `contents:`. If the file isn't a page, start its name with `_` |
| `docweave.yaml belongs next to the docs folder` | Move it one folder up |
| `Docweave already creates x` | Rename or remove that file in `_public` |

### Commands

| Message | What to do |
|---|---|
| `There is no docs folder at …` | Run the command in your project, or [name another folder](./docweave-file.md#building) with `docs` |
| `… already has files that Docweave didn't create` | Choose another folder with `out`, or empty this one if you don't need it |
| `Couldn't start the server: … EADDRINUSE` | The port is in use. Try `--port 4001` |

### Plugins

| Message | What to do |
|---|---|
| `There is no plugin at ./x` | Check the path. It starts from the folder of `docweave.yaml` |
| `Plugin "x" isn't installed` | Run the command in the message. For a local file, start the name with `./` |
| `… is TypeScript, which needs Node 22.18 or newer` | Update Node, or write the plugin in JavaScript |
| `… is made for plugin version …` | Update Docweave or the plugin, as the message says |

## Questions

### Why isn't my page in the sidebar?

- Its name, or a folder's, starts with `_` or `.`.
- It, or a folder above it, has `visibility` set to `internal` or `private`, or has `listed: false`.
- It is in another tab. The sidebar shows only the current tab.

### Why isn't my image published?

Only files that a page uses are copied. Files that only your CSS uses go in [`docs/_public`](../writing/files-and-folders.md#files-to-publish-as-they-are).

### Why does my HTML appear as text?

Docweave doesn't run HTML in pages. Use a [component](../writing/components.md) or [write a block](../extending/blocks.md).

### Why does my tag appear as text?

A tag must start with a capital letter, and be the first thing on its line or follow another tag.

### Why are the preview and my published site different?

The preview shows internal and private pages, and the published site doesn't. Everything else is made by the same code. If a change is missing, build and publish again, and reload the page without the browser's cache.

### Why has the published site no styles?

The `_docweave` folder is missing. Upload the whole output folder. Some tools skip names that start with `_` or `.`.

### Why do links on the "not found" page lead to the wrong place?

Set [`url`](../getting-started/publishing.md#set-your-address), including the subfolder.

### Do my readers' searches leave my site?

No. Search runs in their browser.

## Still stuck?

[Open an issue](https://github.com/joatloa/docweave/issues) with the message, the command you ran, and the smallest page that shows the problem.
