---
title: Command line
description: The docweave commands.
icon: terminal
---

Run these in the folder that holds `docs`, or add the project's folder at the end.

## dev

```bash
npx docweave dev
```

Previews the site at `http://localhost:4000` and updates it as you edit. Mistakes appear on the page. Nothing is written to disk. Use `--port` for another port.

## build

```bash
npx docweave build
```

Finds every page, checks the site and writes it to `dist`. If there is any mistake, it lists them all and leaves the previous build alone.

| Option | Purpose |
|---|---|
| `--out <folder>` | Write the site somewhere else |
| `--internal` | Make the [internal site](../writing/internal-docs.md), in `dist-internal` |

## check

```bash
npx docweave check
```

Reports everything `build` would, without writing the site. Add `--internal` to check the internal site.

## plugins

```bash
npx docweave plugins
```

Lists the project's [plugins](../extending/plugins.md) and what each one adds.

## What build writes

| File | Purpose |
|---|---|
| `guides/auth/index.html` | The page at `/guides/auth` |
| `guides/auth.md` | Its Markdown source |
| `llms.txt` | An index of the site for AI tools |
| `404.html` | Shown for addresses that don't exist |
| `sitemap.xml` | For search engines, if `url` is set |
| `_docweave/manifest.json` | Pages and navigation, for scripts and tools |
| `_docweave/search.json` | Text for search |
| `_docweave/` | The theme, fonts and script |

Private and unlisted pages are in none of the lists. To use your own `llms.txt` or `sitemap.xml`, put it in `docs/_public`.
