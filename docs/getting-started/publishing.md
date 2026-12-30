---
title: Publish your site
label: Publishing
description: Build the site and put it on any static host.
icon: globe
---

Publishing has two parts: Docweave builds the website, and a host shows it to the world.

## Build it

```bash
npx docweave build
```

This checks the site and writes it to a folder called `dist`. If there is a mistake, nothing is written, and the last build stays as it was.

The folder holds plain files, so any host that serves files can use it. There is no server or database to run. The site works at the root of a domain, such as `docs.example.com`, or in a subfolder, such as `example.com/docs`.

Add `dist` to `.gitignore`. It can always be made again from your docs.

<Callout>
If your library already builds to `dist`, choose another folder with `out: site` in `docweave.yaml`. Docweave won't write into a folder that has files it didn't create.
</Callout>

### Look at the result

Use `docweave dev` while you write. To look at the built files themselves, serve them with any small web server, such as Python's:

```bash
python -m http.server --directory dist
```

Opening `dist/index.html` by double-clicking isn't enough: links and search need a web server.

## Set your address

Once you know where the site will be, add its full public address to `docweave.yaml`:

```yaml title="docweave.yaml"
url: https://example.github.io/my-library
```

It is used for the sitemap, which helps search engines, for link previews, and for links on the "not found" page. Everything else works without it. Include the subfolder if there is one.

## Choose a host

### Hosts that build for you

Netlify, Vercel, Cloudflare Pages and similar hosts connect to your repository and publish each change. They ask for two settings:

| Setting | Value |
|---|---|
| Build command | `npx docweave build` |
| Output folder | `dist` |

If they ask for a framework, choose "none" or "other". Make sure they use Node 22.12 or newer.

### GitHub Pages

In the repository's **Settings**, open **Pages** and set the source to **GitHub Actions**. Then add this file. It publishes the site whenever the `main` branch changes:

```yaml title=".github/workflows/docs.yml"
name: Docs
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  publish:
    runs-on: ubuntu-latest
    environment: github-pages
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npx docweave build
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
      - uses: actions/deploy-pages@v4
```

### GitLab Pages

```yaml title=".gitlab-ci.yml"
pages:
  image: node:22
  script: npx docweave build --out public
  artifacts:
    paths: [public]
```

### Amazon S3

Turn on static website hosting, with `index.html` as the index document and `404.html` as the error document. A bucket behind CloudFront without website hosting needs a rule that adds `index.html` to folder addresses.

### Any other server

Upload everything in `dist`, including the `_docweave` folder. Set `404.html` as the page for addresses that don't exist, if the server lets you.

## Plugins from npm

If your site uses [plugins](../extending/plugins.md) that are npm packages, the host must install them before it builds. Use `npm ci && npx docweave build` as the build command, or add an `npm ci` step to the workflow.

## Check changes before they are merged

`docweave check` finds the same mistakes as a build but writes nothing. Run it for every pull request, so a broken link never reaches your readers:

```yaml title=".github/workflows/check-docs.yml"
name: Check docs
on: pull_request
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npx docweave check
```

If you also have pages for your team only, read how to publish [internal docs](../writing/internal-docs.md) safely.

## Before you publish

- `npx docweave check` reports 0 problems.
- `url` is the site's real address.
- Drafts are marked `private`, or their names start with `_`.
- You have looked at the site on a phone, and in light and dark.
