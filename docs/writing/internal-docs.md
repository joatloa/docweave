---
title: Internal docs
description: One docs folder, with a site for your users and another for your team.
icon: users
---

Notes for contributors often belong beside the public docs. With Docweave you keep them in one place and build two sites: a public one for users, and an internal one for your team.

## Mark pages as internal

Set `visibility: internal` for a folder, and its pages stay out of the public site:

```yaml title="docs/internal/layout.yaml"
title: Internals
tab: true
defaults:
  visibility: internal
```

The setting covers every page below that folder. The folder's name has no meaning, so call it what you like. It also works on a single page, so a guide for contributors can sit in the section it is about:

```md title="docs/guides/release-process.md"
---
visibility: internal
---
```

## Build both sites

```bash
npx docweave build               # the public site, in dist
npx docweave build --internal    # everything except private pages, in dist-internal
```

<Diagram title="Which pages go to which site">

```mermaid
flowchart LR
  public["<b>public</b> pages"]:::yours --> dist["Public site<br/>dist"]
  public --> inside["Internal site<br/>dist-internal"]
  internal["<b>internal</b> pages"]:::yours --> inside
  private["<b>private</b> pages"]:::yours --> never["Never built"]
```

</Diagram>

| Page's visibility | Public site | Internal site | Preview with `dev` |
|---|---|---|---|
| `public` | Yes | Yes | Yes |
| `internal` | **No** | Yes | Yes |
| `private` | **No** | **No** | Yes |

The internal site contains the public pages too, so nothing has to be written twice. Each site has its own navigation, search and `llms.txt`, made only from the pages it contains.

## Publish them

Publish the two folders to different places, and add both to `.gitignore`.

<Callout type="danger" title="Docweave doesn't add a login">
Put the internal site on a host that restricts who can open it, such as one behind your company's sign-in.
</Callout>

Run both checks for every change, so mistakes in either site are found early:

```bash
npx docweave check
npx docweave check --internal
```

## What keeps internal pages in

- `docweave build` is always public. Only `--internal` adds internal pages, and no setting can turn it on.
- A page can't be more visible than its folder.
- A public page that links to an internal one stops the public build. Remove the link, or mark that page internal too.
- The internal site never replaces the public one, unless you choose the same folder with `--out`.
- Search engines are asked to ignore the internal site. It doesn't use `url`, which is the address of the public site.

## What it can't hide

- **Your repository.** Anyone who can read it can read every page in it.
- **Parts of a public page.** Its Markdown source is published as you wrote it, including comments. Put internal notes on a page of their own.
- **Files that public pages use.** An image in an internal folder is published if a public page shows it.
- **Files in `_public`.** They are in both sites.
