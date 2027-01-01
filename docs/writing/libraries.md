---
title: Several libraries
description: One site for all the libraries in a repository, each with its own pages and menu.
icon: library-big
---

If your repository has several libraries, they can share one site. Each keeps its docs beside its code and has its own sidebar, and search covers all of them.

With only one library, you need none of this.

## Add a library

Give every library a `docs` folder, and list the libraries in the project's `docweave.yaml`:

```text
docweave.yaml
docs/                          the project: /, /choosing
packages/
  core/
    docweave.yaml              optional
    docs/                      /core, /core/install
  networking/
    docs/                      /networking
```

```yaml title="docweave.yaml"
name: Acme
libraries:
  - packages/core
  - packages/networking
```

- **The folder's name is the address.** To choose another, write `{ folder: packages/acme-core, address: core }`.
- **The order of the list is the order in the menu.**
- **The project's own `docs` is for what belongs to everything,** such as the homepage and how to choose a library. Without it, the homepage lists the libraries.

Run all commands in the project, as before.

## Describe a library

A library can have a `docweave.yaml` of its own:

```yaml title="packages/core/docweave.yaml"
name: Acme Core
description: The runtime that everything else uses.
```

It can set `name`, `description`, `url`, `repository`, `edit`, `links`, `docs` and `reference`. Everything else, such as the theme and plugins, is the same in the whole site and belongs in the project's file. Its tabs and order come from its own [`layout.yaml`](../reference/layout-file.md) files.

## Link between libraries

Link to the file, as everywhere else:

```md
[Retries](../../networking/docs/retries.md)
```

Such links also work on a code host, and every build checks them. An address that starts with `/` stays in the same library: in `packages/core/docs`, `/install` is `/core/install`.

## Keep a library internal

Set `visibility: internal` under `defaults` in the library's `docs/layout.yaml`. The public site then doesn't mention the library at all, not even in the menu. The [internal site](./internal-docs.md) has it.

## What readers see

A menu beside the site's name switches between the project and its libraries. Search results from the library they are in come first, and every result names its library.
