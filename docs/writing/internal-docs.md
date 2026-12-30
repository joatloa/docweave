---
title: Internal docs
description: One docs folder, with a site for your users and another for your team.
icon: users
---

Notes for contributors often belong beside the public docs. Mark them `internal`, and they stay out of the public site:

```yaml title="docs/internal/layout.yaml"
title: Internals
tab: true
defaults:
  visibility: internal
```

The setting covers every page below that folder. It also works on a single page, so a guide for contributors can sit in the section it is about.

## Build both sites

```bash
npx docweave build               # the public site, in dist
npx docweave build --internal    # everything except private pages, in dist-internal
```

The internal site contains the public pages too, so nothing has to be written twice. Each site has its own navigation, search and `llms.txt`, made only from the pages it contains.

Publish the two folders to different places. Docweave doesn't add a login, so put the internal site on a host that restricts who can open it. Add both folders to `.gitignore`.

## What keeps internal pages in

- `docweave build` is always public. Only `--internal` adds internal pages, and no setting can turn it on.
- A page can't be more visible than its folder.
- A public page that links to an internal one stops the public build.
- The internal site never replaces the public one, unless you choose the same folder with `--out`.
- Search engines are asked to ignore the internal site. It doesn't use `url`, which is the address of the public site.

Run `docweave check` and `docweave check --internal` for every change, so mistakes in either site are found early.

## What it can't hide

- **Your repository.** Anyone who can read it can read every page in it.
- **Parts of a public page.** Its Markdown source is published as you wrote it, including comments between the `---` lines. Put internal notes on a page of their own.
- **Files that public pages use.** An image in an internal folder is published if a public page shows it.
