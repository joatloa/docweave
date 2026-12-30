---
title: Command line
description: The docweave commands, their options, and what they write.
icon: terminal
---

| Command | Use it to |
|---|---|
| [`dev`](#dev) | See your site while you write |
| [`build`](#build) | Make the website to publish |
| [`check`](#check) | Find mistakes, for example in CI |
| [`plugins`](#plugins) | See which plugins are active |

Run these in the folder that holds `docs`, or add the project's folder at the end:

```bash
npx docweave build ../my-library
```

`npx docweave --help` prints a summary.

## dev

```bash
npx docweave dev
```

Previews the site at `http://localhost:4000` and updates it as you edit. Mistakes appear at the end of the page and in the terminal. Nothing is written to disk. Press Ctrl+C to stop.

| Option | Purpose |
|---|---|
| `--port <number>` | Use another port. `0` chooses a free one |

The preview shows every page, including unlisted, internal and private ones. Only your computer can open it.

It notices changes in `docs`, in `docweave.yaml` and in the folders of [local plugins](../extending/plugins.md). Restart it after changing the `docs` setting, or files elsewhere that a plugin reads.

## build

```bash
npx docweave build
```

Finds every page, checks the site and writes it to `dist`. If there is any mistake, it lists them all and leaves the previous build alone.

| Option | Purpose |
|---|---|
| `--out <folder>` | Write the site somewhere else |
| `--internal` | Make the [internal site](../writing/internal-docs.md), in `dist-internal` |

The folder is emptied first. To protect your files, Docweave refuses a folder that has files it didn't create, one that contains your project, and one inside `docs`.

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

## Messages

A mistake is shown with its file, and its line where possible:

```text
guides/auth.md:12: Unknown component "calout". If a plugin adds it, list the plugin in docweave.yaml
```

**Problems** stop a build. **Warnings** are advice and don't. [Troubleshooting](./troubleshooting.md) explains the common ones.

Commands end with the exit code `0` if all is well and `1` if there is a problem, so CI systems notice.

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
| `_docweave/` | The theme, fonts, scripts and files of plugins |
| `.nojekyll` | Makes GitHub Pages publish `_docweave` |

Images and other files that pages use are copied too, and so is everything in [`docs/_public`](../writing/files-and-folders.md#files-to-publish-as-they-are).

Private and unlisted pages are in none of the lists. To use your own `llms.txt` or `sitemap.xml`, put it in `docs/_public`.

### manifest.json

Use this file if a script needs to know what is on your site:

```json title="_docweave/manifest.json"
{
  "version": 1,
  "name": "My library",
  "pages": [
    { "route": "/", "title": "My library" },
    { "route": "/guides/auth", "title": "Signing in", "description": "How users sign in." }
  ],
  "tabs": [
    { "label": "Home", "items": [{ "route": "/", "label": "Home" }] },
    {
      "label": "Docs",
      "items": [
        {
          "title": "Guides",
          "route": "/guides",
          "items": [{ "route": "/guides/auth", "label": "Signing in" }]
        }
      ]
    }
  ]
}
```

`pages` is in reading order. An item in `tabs` is a page, or a folder with `items` of its own. Values that aren't set, such as `description` and `icon`, are left out. `version` changes when the format does. The other files in `_docweave` can change in any release.
