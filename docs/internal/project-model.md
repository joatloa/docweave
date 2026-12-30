---
title: Project model
description: How one project can hold several libraries and serve several audiences.
---

| Part | Status |
|---|---|
| One library, public and internal sites | Built |
| Several libraries in a project | Designed, not built |
| Links between separate projects | Direction only |

## The idea

Two questions are independent, so they get separate answers:

- **What is documented?** One or more *libraries*.
- **Who is it for?** An *audience*.

A **site** is one build of a project: some of its libraries, for one audience.

| | Public | Internal |
|---|---|---|
| **All libraries** | `docweave build` | `docweave build --internal` |
| **Only `core`** | `docweave build --library core` | `docweave build --library core --internal` |

The table is never written down by the author. Libraries are listed in `docweave.yaml`, an audience is a setting on a page or folder, and the site is chosen by the command.

| Word | Meaning |
|---|---|
| **Project** | A folder with `docs/` and, usually, `docweave.yaml`. Where Docweave runs |
| **Library** | Something readers use and learn by itself, with its own `docs/` |
| **Package** | What a language's tools publish: an npm package, a crate |
| **Audience** | Who a build is for: `public` or `internal` |
| **Site** | The output of one build. It stands alone on any host |

A library isn't always one package. A Rust library may be a crate and its macro crate, and readers see one thing. So navigation knows only libraries, and only the [API reference](./api-reference.md) knows packages.

## One library

Nothing changes. A project that lists no libraries *is* the library, and its author never meets the word.

## Several libraries

> Not built. This is the design to build from.

### What the author creates

```text
docweave.yaml
docs/                          the project: /, /guides/choosing
packages/
  core/
    docweave.yaml              name and description (optional)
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

- **A library's docs sit beside its code.** They follow the same rules as any `docs` folder, so a single-library project becomes a library by being listed.
- **Its folder's name is its address.** `{ folder: packages/acme-core, address: core }` changes it.
- **The list's order is the order readers see.**
- **What belongs to the whole project goes in the project's own `docs/`:** the homepage, how to choose a library, guides that use several.
- **The project's `docs/` can't also own a library's address.** A folder `docs/core` beside a library at `/core` is an ordinary conflict.

### Which settings go where

| Belongs to | Settings |
|---|---|
| A library's `docweave.yaml` | `name`, `description`, `url`, `repository`, `links`, `docs` |
| The project only | `theme`, `plugins`, `stylesheet`, `logo`, `favicon`, `animations`, `action`, `social`, `out`, `libraries` |

A project setting in a library's file is an error that says where it goes. One theme and one set of blocks therefore apply everywhere, and a page draws the same in every site. A library can't list libraries of its own.

### What readers see

- **Each library has its own space.** Its sidebar and header tabs are its own, built from its own `layout.yaml` files. They are the same in a shared site and alone.
- **A menu beside the logo switches** between the project and its libraries.
- **Search covers the whole site.** Results name their library, and those from the current one come first.
- **A library with no pages for this audience isn't there at all,** not even in the menu.

### One library as a site of its own

`docweave build --library core` writes only that library, at `/` instead of `/core`, to `dist-core`. It keeps the project's look and uses the library's `name` and `url`. The command runs in the project, so links to the rest can still be checked.

A library that should share nothing is simply its own project. Running Docweave inside its folder does that, and then it knows nothing of the others.

### Links between libraries

Authors link to files, as everywhere else:

```md
[Retries](../../networking/docs/retries.md)
```

This works on a code host too. The build turns it into:

| The target is | Result |
|---|---|
| In this site | A relative link |
| In another library of the project | Its public address: the library's `url`, or else the project's `url` with the library's address |
| There, but neither `url` is set | An error that asks for one |
| Internal, in a public build | An error, as within one library |

The target page and heading are checked in every case, because all libraries are read even when one is written. Links to symbols go through their IDs, which contain the package and so don't depend on where a library is published.

### Separate projects

Libraries in different repositories can form an ecosystem without sharing a site. A project would name the address of another site, and links would resolve through that site's `manifest.json`. This is the same mechanism as linking to external API docs, so it is designed with that, in stage 2. Still open: how builds stay repeatable when the other site changes.

## Audiences

Built. The [user guide](../writing/internal-docs.md) covers use.

There are two, and one contains the other: internal readers see everything public ones do. That gives one rule for inheritance (the strictest wins) and one for links (never from public to internal).

**A page's subject is not its audience.** A public page may explain how a library works inside, as some readers want to know. `internal` is for what only maintainers need, and nothing is guessed from a folder's name.

**`private` is not an audience.** It means nobody. **`unlisted` isn't one either.** It is about being listed, not about who may read, and shares a setting with audiences only because that is convenient. One consequence is that a page can't be both: an internal page in an unlisted folder is listed in the internal site. Splitting them into `visibility` and `listed` is an [open question](./plan.md#open-questions).

### Why internal pages can't leak

1. **Public is the default, and only a flag widens it.** A setting could be committed by mistake and change what CI publishes.
2. **Excluded pages are removed before anything is generated.** Navigation, search, the manifest, `llms.txt` and plugins never see them, so no output has to remember to filter.
3. **The strictest value on the path wins.** Moving a page into an internal folder is always enough.
4. **Unknown values stop the build.** A misspelled `visibility` can't fall back to public.
5. **The two sites have different folders.** Otherwise an internal build could be deployed as `dist`.
6. **Tests search the whole output** for text from excluded pages. A new kind of output is covered without a new test.

With libraries, the same rules apply inside each one. `visibility: internal` in a library's root `layout.yaml` hides the whole library, and its API reference with it.

**Parts of a page can't be internal.** The Markdown source of a public page is published as written, so a block that hides its content in HTML would still leak it there. Such a block needs that output to be generated from filtered content first.

## Alternatives

| Option | Why not |
|---|---|
| **A folder per library in one `docs/`,** with `tab: true` | Works today, and stays right for closely related parts. But docs are far from their code, header tabs run out, and a library can't be published alone |
| **One project per library, linked by hand** | No shared search or look, and links aren't checked |
| **A `sites:` list in `docweave.yaml`,** each with libraries, audience and theme | Every project would have to learn a matrix to get two outputs. It can be added later as names for commands, if flags become too many |
| **Audiences as folders or as a second project** | Forces audience to be the first level of every hierarchy, and copies or splits what both share |
| **Finding libraries from the workspace** (`pnpm-workspace.yaml`, `Cargo.toml`) | A new private package with a `docs` folder would publish itself. `check` could suggest unlisted ones instead |
| **Named audiences,** such as partners | They need not contain one another, so "strictest wins" stops being an answer. Waits for a real case. `--internal` can then become short for `--audience internal` |

## The cost

- **A shared site ties releases together.** Libraries with separate versions show their current docs side by side. A project that needs more publishes its libraries alone.
- **Two places for a library's identity.** Its `docweave.yaml` can disagree with its `package.json`. Reading the name from there is possible later, but would tie a language-neutral file to one language.
- **`--library` is a second way to build a library's folder.** It exists because only the project knows the shared look and the other libraries.

## What it changes in the code

Today one build has one docs folder, one plan and one navigation. A library adds another of each, so the change is from one to many, in the existing order of steps:

| Step | Change |
|---|---|
| Read | `loadProject` reads several docs folders, so a project has several `SourceDocs`. A file is identified by library and path |
| Routes | `planRoutes` runs per library, unchanged. A new step adds each library's address and finds conflicts between them |
| Navigation | `buildSite` runs per library, unchanged, which is what makes a space look the same alone |
| Links | `resolveLink` needs every docs folder, to know which library a path is in |
| Output | The manifest and search entries gain a library. For one library they stay as they are |
| `_public` | A library's own goes to the root of its address |

Reference pages are added per library, so the read and route steps should exist before the API reference is built on them.
