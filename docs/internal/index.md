---
title: Working on Docweave
description: Set up the repository, find your way around, and keep these pages true.
---

These pages are for people who change Docweave itself. They are [internal docs](../writing/internal-docs.md): `pnpm dev` shows them and the public site doesn't.

## Set up

You need Node 22.12 or newer, and pnpm. The tests of the Rust adapter also need Rust with a nightly toolchain, and are skipped without it.

```bash
pnpm install
pnpm build
pnpm dev      # this site at http://localhost:4000
```

| Command | Does |
|---|---|
| `pnpm clean` | Removes build output. Run it, then `pnpm build`, if a build fails after files moved |
| `pnpm test` | Builds and runs all tests |
| `pnpm check` | Checks the public and the internal docs |
| `pnpm test:package` | Packs the npm package, installs it elsewhere and tries it |
| `pnpm site` | Builds the public site to `_site` |

## Where to look

| Question | Page |
|---|---|
| What are projects, libraries, audiences and sites? | [Project model](./project-model.md) |
| How do files become a website? | [Architecture](./architecture.md) |
| Why does the plugin contract look like this? | [Extensibility](./extensibility.md) |
| How do API references work? | [API reference](./api-reference.md) |
| Why was something decided? | [Decisions](./decisions.md) |
| What comes next? | [Plan](./plan.md) |

New here? Read the public [How it works](../getting-started/how-it-works.md) first, then [Architecture](./architecture.md). The public [glossary](../reference/glossary.md) explains the words users see, and the [project model](./project-model.md#the-idea) those used in the code.

## Making a change

| To change | Start in | Also update |
|---|---|---|
| A setting in `docweave.yaml` or `layout.yaml` | `core/src/config`, and its type in `core/src/model.ts` | Its [reference page](../reference/docweave-file.md) |
| A theme setting | `core/src/config/theme.ts`, `plugin/src/theme.ts`, `renderer/src/theme/styles.ts` | [Theme](../extending/theme.md) |
| A built-in component | `renderer/src/content/built-in-blocks.ts` | [Components](../writing/components.md) |
| A region or hook | `plugin/src`, and `cli/src/plugins/contributions.ts` | [Regions and hooks](../extending/regions-and-hooks.md), [plugin API](../reference/plugin-api.md) |
| What a language's tools say | `adapter-*/src` | [API reference](../writing/api-reference.md) |
| How symbols are shown | `api/src` | [API reference](../writing/api-reference.md) |
| A command or option | `cli/src/index.ts`, `cli/src/commands` | [Command line](../reference/cli.md) |
| The text of a message | Where it is reported | [Troubleshooting](../reference/troubleshooting.md), if it is listed |

Run `pnpm test` and `pnpm check` before you open a pull request. CI runs both on Linux and Windows, and tries the packed npm package too.

## Keeping docs true

1. **One home for each fact.** What a user can do is in the public docs, and only there. These pages link to it and add the reasons and the internals.
2. **Describe what is, in the present tense.** A part that isn't built says so at its top.
3. **Change a page in the same pull request as the code** it describes.
4. **A design shrinks once it is built.** Its user-facing part moves to the public docs, its reasons stay, and the rest is deleted. Git keeps the history.
5. **Prefer a test to a sentence.** If a rule can be tested, test it, and name the rule here without its details.
6. **The plan lists only unfinished work.** Finished work is in the public [roadmap](../roadmap.md).

`pnpm check` runs in CI and catches links to pages and headings that have moved. It can't tell that a sentence is outdated, which is why these pages are few and short.
