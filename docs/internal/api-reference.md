---
title: API reference
description: The direction for reference pages made from code.
---

> Not built. The direction is decided and the details are not.

The API reference is part of the core product. Only reading a language is an extension.

```text
LANGUAGE ADAPTER (plugin)     CORE                      CORE
compiler output, source   ->  shared API model      ->  pages, search, links
"what does this tool say?"    "what does it mean?"      "how is it shown?"
```

| Step | Owner | Knows |
|---|---|---|
| **Extract** | Adapter | One language's tools. Returns symbols in the model's shape |
| **Normalise** | Core | Checks the model, gives symbols stable IDs, resolves links, applies visibility |
| **Render** | Core | Draws symbols with blocks, in the site's navigation and search |

- An adapter never draws and never chooses an address. A new language gets the whole reference for free.
- The core never runs a compiler.
- Reference pages enter at route planning, like pages from the `pages` hook. They get the same order, layouts and checks.
- Adapters will be a fifth part of a plugin, `languages`. It stays undefined until the model has been shaped by TypeScript and Rust together, which differ most.

## Libraries and packages

A [library](./project-model.md) has one reference, which covers one or more packages. Its pages sit in that library's space.

Symbol IDs use language, package and public path, such as `rust:core/runtime::Runtime`. They contain no library and no address, so a link survives when a package moves to another library or a library to its own site.

## Internal APIs

An adapter reports what the code says, such as `@internal` or `#[doc(hidden)]`. The core turns that into the same visibility pages have:

- The strictest of the symbol's own visibility and its folder's wins.
- Excluded symbols are removed before anything is drawn. That includes mentions in other signatures, which become plain text without a link.
- A public guide that links to an internal symbol is an error.

An excluded type's *name* can still appear in a public signature. That is a fact about the public API, and the build should warn about it.
