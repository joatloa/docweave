---
title: API reference
description: Pages for every function and type, made from your code.
icon: code-xml
---

Docweave can read a package and add a page for everything it exports, in the same site and search as your guides. This site has one too: the [plugin contract](symbol:docweave/plugin).

It reads **TypeScript** and **Rust**. Each language is a plugin, so a site without an API reference doesn't need it.

<Diagram title="From your code to its pages. Strong outlines are what you write">

```mermaid
flowchart LR
  code["Your code and<br/>its comments"]:::yours --> language["Language plugin<br/>reads the package"]
  settings["<b>reference</b><br/>in docweave.yaml"]:::yours --> language
  language --> pages["A page for<br/>each symbol"]
  guides["Your guides"]:::yours <-->|links| pages
```

</Diagram>

## Add one

<Tabs>
  <Tab title="TypeScript">

  ```bash
  npm install --save-dev docweave-typescript
  ```

  ```yaml title="docweave.yaml"
  plugins: [docweave-typescript]
  reference:
    packages:
      - { language: typescript }
  ```

  The package is read as its users get it: through `exports` in `package.json`, from the `.d.ts` files. So build the package first.

  </Tab>
  <Tab title="Rust">

  ```bash
  npm install --save-dev docweave-rust
  rustup toolchain install nightly
  ```

  ```yaml title="docweave.yaml"
  plugins: [docweave-rust]
  reference:
    packages:
      - { language: rust }
  ```

  Only reading the crate needs the nightly toolchain. Your crate can stay on any other. The result goes in `target/docweave`, away from your own `target/doc`.

  </Tab>
</Tabs>

The reference appears in a tab of its own, at `/api`.

## Settings

```yaml title="docweave.yaml"
reference:
  address: api
  packages:
    - { language: typescript, folder: packages/core }
    - { language: rust, folder: crates/runtime, address: runtime, options: { features: [full] } }
  external:
    some-package: https://some-package.example/api
```

| Setting | Purpose |
|---|---|
| `address` | Where the reference is. The default is `api` |
| `packages` | What to document, in this order |
| `external` | The docs of other packages. Types from them then link there |

Each package has:

| Setting | Purpose |
|---|---|
| `language` | `typescript` or `rust`, or the language of another plugin |
| `folder` | The package's folder, relative to this file. The default is the same folder |
| `address` | Its part of the address. Taken from the package's name if missing |
| `options` | Settings of the language, as below |

With [several libraries](./libraries.md), `reference` goes in the `docweave.yaml` of the library it belongs to.

### TypeScript options

| Option | Purpose |
|---|---|
| `entries` | Files to read instead of those in `package.json`, such as `[src/index.ts, plugin=src/plugin.ts]`. The name before `=` is the entry point |

With source files you don't have to build first. Types that you didn't write are then worked out, and don't have links.

### Rust options

| Option | Purpose |
|---|---|
| `features` | Features to turn on. Without it, your settings for docs.rs are used |
| `toolchain` | Another toolchain than `nightly`, such as `nightly-2026-12-08` |
| `json` | A file that rustdoc made earlier, for computers without that toolchain |

Rust calls the format that Docweave reads unstable, so a new nightly can change it. The message then says so. Until `docweave-rust` is updated, set `toolchain` to an older one. In CI, always name a date.

## Write for it

The text comes from your comments. They are Markdown, and the first paragraph is also the summary in lists.

- **TypeScript:** `/** ... */`, with tags such as `@param`, `@returns`, `@example` and `@deprecated`. `{@link Name}` makes a link.
- **Rust:** `///` and `//!`, with links like `` [`Name`] ``. Hidden lines in examples stay hidden.

Names in signatures link to their own page, or to the docs of Rust's standard library, docs.rs and JavaScript's built-in types.

## Link to it

Write `symbol:` and a name:

```md
Call [`definePlugin`](symbol:definePlugin) first.
```

This gives: Call [`definePlugin`](symbol:definePlugin) first.

- A member is written as in the code: `symbol:Plugin.setup`, or `symbol:Runtime::spawn` in Rust.
- If several things have that name, the build stops and lists the full names, such as `symbol:rust:runtime/time::Sleep`.
- `symbols` on an [example](./components.md#example) makes links too.

Each symbol's page lists the guides and examples that mention it, under "Used in".

A link by name keeps working when the package moves to another library.

## Leave things out

What you don't export isn't documented. For the rest:

| In your code | Public site | [Internal site](./internal-docs.md) |
|---|---|---|
| `@internal`, or `#[doc(hidden)]` | No | Yes |
| `@hidden`, `@private` or `@ignore` | No | No |

If a public signature names a hidden type, the name stays as plain text and the build warns you.

To keep a whole reference internal, add `docs/api/layout.yaml` with `visibility: internal` under `defaults`.

## Arrange it

The reference behaves like a folder in `docs`. Add files there to change it:

- `docs/api/layout.yaml` sets its title, icon and order, and replaces the default. Keep `tab: true` if it should stay in the header.
- `docs/api/core/index.md` replaces the overview of the package at `/api/core`.

## For scripts and AI tools

Every symbol's page is published as Markdown too. `llms.txt` lists packages and modules, but not every symbol. `_docweave/api.json` has [all symbols as data](../reference/cli.md#api-json).
