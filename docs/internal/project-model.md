---
title: Project model
description: How one project can hold several libraries and serve several audiences.
---

| Part | Status |
|---|---|
| One library, public and internal sites | Built |
| Several libraries in a project | Built |
| One library as a site of its own | Designed, not built |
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

Built. The [user guide](../writing/libraries.md) covers use. Behind it:

- **A library's docs sit beside its code,** and follow the same rules as any `docs` folder. So a single-library project becomes a library by being listed.
- **Each is built as if it were alone,** and then moved to its address. That is what makes it look the same in a shared site and by itself.
- **One theme and one set of blocks apply everywhere,** so a page draws the same in every site. That is why a project setting in a library's file is an error.
- **Every file has one name in the project.** Files of the project's own docs are named from that folder, as they always were, and those of a library from the project: `packages/core/docs/install.md`. Messages, links and plugins use the same names. See `core/src/routes/places.ts`.
- **A library with no pages for this audience isn't there at all,** not even in the menu.
- **Search picks the best results first,** and only then puts the current library at the top. A weak result there never hides a good one elsewhere.

### One library as a site of its own

> Not built. This is the design to build from.

`docweave build --library core` writes only that library, at `/` instead of `/core`, to `dist-core`. It keeps the project's look and uses the library's `name` and `url`. The command runs in the project, so links to the rest can still be checked.

A library that should share nothing is simply its own project. Running Docweave inside its folder does that, and then it knows nothing of the others.

### Links between libraries

A link to a file in another library becomes:

| The target is | Result |
|---|---|
| In this site | A relative link. Built |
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

**`private` is not an audience.** It means nobody. Being listed isn't about who may read either, so `listed` is a setting of its own, and a page can be both internal and unlisted.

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
