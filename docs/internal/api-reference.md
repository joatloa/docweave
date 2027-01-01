---
title: API reference
description: How code becomes reference pages, and why the parts are split this way.
---

How to use it is in the public docs: the [API reference](../writing/api-reference.md), and the contract for [languages](../reference/plugin-api.md#languages).

```text
LANGUAGE ADAPTER (plugin)     PACKAGES/API              CORE, RENDERER
compiler output, source   ->  shared model          ->  pages, search, links
"what does this tool say?"    "what does it mean?"      "how is it shown?"
```

| Step | Where | Knows |
|---|---|---|
| **Extract** | `adapter-*` | One language's tools. Returns symbols in the shape of `plugin/src/languages.ts` |
| **Plan** | `api/src/plan.ts` | Gives every symbol a file, an address and an ID. The same for every build |
| **Settle** | `api/src/settle.ts` | One site. Leaves out excluded symbols, resolves links, fills the pages |
| **Draw** | `api/src/blocks.ts` | Blocks, with the same contract as those of plugins |

- **An adapter never draws and never chooses an address.** A new language gets the whole reference for free.
- **Reference pages enter at route planning,** as `MadeDocs`. They get the same order, layouts, conflicts and checks as files.
- **They are empty until the site is known.** `buildSite` removes excluded pages, and `settleReference` then fills the rest. So text of an internal symbol never reaches a page that could leak it.
- **A site without a reference never loads `api`.** `cli/src/reference.ts` is the only file that imports it, and a test checks that.
- **Packages are read again only if a file in `sources` has changed.** Otherwise each edit of a page in `dev` would run a compiler.

## Names and addresses

An ID has the language, package and public path, such as `rust:core/runtime::Runtime`. It contains no library and no address, so a link by name survives when a package moves.

**The kind is in the address,** as in `/api/core/struct-Runtime`. Names that differ only in capitals are common in code, such as `Html` and `html`, and addresses ignore capitals. Adding the kind only when needed would change an address when another symbol appears. For the same reason the package is always in it, even if it is the only one.

**A symbol is documented once.** Other names for it are aliases, which are listed and lead to it. Without this, packages that export everything twice would have twice the pages.

## Audiences

An adapter reports what the code says. The strictest of the symbol's own visibility and that of everything around it wins, as for pages.

The *name* of an excluded type can still be in a public signature. That is a fact about the public API, so it stays as plain text and the build warns. A link to it from a page is an error.

## Large references

Every page repeats its navigation, so the size of a site grows with the square of its pages. In a tab with more than 300 pages, sections around the current page are complete and the others are links.

`llms.txt` leaves out symbols for the same reason. The pages of packages and modules lead to them.

## TypeScript

- **It uses TypeScript's own API,** in `extract.ts` only. TypeDoc 0.28 stops at TypeScript 6.0, and the API of 7.1 is fast enough to read a package in well under a second.
- **A signature is the text of the declaration,** in which names become links. It looks as the author wrote it, and nothing has to be printed again.
- **Published `.d.ts` files are read by default.** They are what users get, and every type is written out.
- **Comments are parsed here.** The compiler's own version of them has lost where `{@link}` leads.

## Rust

- **It reads rustdoc's JSON.** The format is unstable, so only versions that were tested are accepted. To support a new one, add it to `FORMATS` in `cargo.ts`, and change the nightly in `ci.yml`.
- **It has its own target folder.** Cargo deletes `target/doc` when rustdoc's output format changes, and that folder is the author's.
- **It never installs anything.** Rustup would otherwise download a missing toolchain during a build.
- **An item is documented where it is defined,** if that path is public, and otherwise at its shortest re-export.

## Known limits

| Limit | Until |
|---|---|
| Types that TypeScript works out in source files have no links | Someone needs it. Published types have them |
| Members inherited from another exported type aren't repeated | The link to that type isn't enough |
| Traits don't list what implements them | It is asked for |
| Signatures aren't coloured | Colours and links can be combined |
