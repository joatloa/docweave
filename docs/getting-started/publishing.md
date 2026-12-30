---
title: Publish your site
label: Publishing
description: Build the site and put it on any static host.
icon: globe
---

```bash
npx docweave build
```

This writes the complete website to `dist`. Upload that folder to any host that serves files. It works at the root of a domain or in a subfolder, without changing a setting.

Add `dist` to `.gitignore`. It can always be made again from your docs.

<Callout>
If your library already builds to `dist`, choose another folder with `out: site` in `docweave.yaml`. Docweave won't write into a folder that it didn't create.
</Callout>

## Hosts that build for you

Netlify, Vercel, Cloudflare Pages and similar hosts ask for two settings:

| Setting | Value |
|---|---|
| Build command | `npx docweave build` |
| Output folder | `dist` |

## GitHub Pages

In the repository's **Settings**, open **Pages** and set the source to **GitHub Actions**. Then add this file:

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

## GitLab Pages

```yaml title=".gitlab-ci.yml"
pages:
  image: node:22
  script: npx docweave build --out public
  artifacts:
    paths: [public]
```

## Amazon S3

Turn on static website hosting, with `index.html` as the index document and `404.html` as the error document. A bucket behind CloudFront without website hosting needs a rule that adds `index.html` to folder addresses.

## Set your address

Add the site's public address to `docweave.yaml`:

```yaml
url: https://example.github.io/my-library
```

It is used for the sitemap, link previews and links on the "not found" page. Everything else works without it.
