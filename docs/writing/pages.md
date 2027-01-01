---
title: Writing pages
label: Pages
description: Settings, templates, visibility, links and images.
icon: file-text
---

A page is a Markdown file. Its settings go between two `---` lines at the very top, and all of them are optional:

```md title="docs/guides/oauth.md"
---
title: Signing in with OAuth
label: OAuth
icon: key-round
---

Users can sign in with another account.
```

A page without settings can leave out the `---` lines. For formatting text, see the [Markdown guide](./markdown.md).

## Settings

| Setting | Purpose |
|---|---|
| `title` | The main heading and browser title. Taken from the file name if missing. |
| `label` | A shorter name for the sidebar. |
| `description` | A summary, shown under the heading and in search engines. |
| `icon` | An [icon](../reference/docweave-file.md#icons) for the sidebar. |
| `template` | The page's [layout](#templates). |
| `visibility` | [Who can see the page](#visibility). |
| `listed` | `false` keeps it [out of navigation and search](#unlisted-pages). |
| `tab` | `true` gives a page directly inside `docs` its own [header tab](./files-and-folders.md#tabs). |
| `hero` | The [introduction panel](../reference/layout-file.md#introduction-panel), for this page only. |

A folder can set `template`, `visibility`, `listed` and `hero` for [all its pages](../reference/layout-file.md#defaults). A page's own setting wins, except that `visibility` can only get stricter, and a page in an unlisted folder stays unlisted.

Settings are written in YAML. Put quotes around a value that contains a colon followed by a space, or that looks like a number: `title: "Version 2: what changed"`, `title: "2.0"`.

The order of pages isn't a page setting. It goes in the folder's [`layout.yaml`](./files-and-folders.md#order).

### The title

Docweave shows `title` as the main heading, so start your text with a paragraph. If you write a `# Heading` yourself, it is used instead, and the page shows no second one. The title's copy button and description are then left out too.

## Templates

| Value | Layout | Good for |
|---|---|---|
| `doc` | Sidebar, content, and "On this page". The default | Guides and reference |
| `page` | One column, with no sidebar | A page that stands alone, such as a licence |
| `landing` | Content beside the [introduction panel](../reference/layout-file.md#introduction-panel) | The homepage |

## Visibility

| Value | Result |
|---|---|
| `public` | Shown everywhere. The default. |
| `internal` | Only in sites built with `--internal`. |
| `private` | Never built. |

`docweave dev` shows all of them, so you can work on private pages. If a folder and a page disagree, the stricter value wins.

To publish one site for users and another for your team, see [internal docs](./internal-docs.md).

### Unlisted pages

A page with `listed: false` has an address, but isn't in the sidebar, search or sitemap. In a folder's `defaults` it covers every page below. It works with any visibility.

<Callout type="warning">
Anyone who has the address of an unlisted page can read it. Don't use it for secrets.
</Callout>

## Links

Link to the file, relative to the current page. These links also work when reading the files on GitHub or GitLab:

```md
[Installation](./installation.md)
[A page one folder up](../faq.md)
[A heading on another page](./installation.md#requirements)
[A heading on this page](#visibility)
[Another website](https://example.com)
```

- `./` means "in this folder", and `../` means "one folder up".
- A link that starts with `/` begins at the `docs` folder.
- To link to a folder's page, link to its `index.md` or to the folder.
- Links can start with `https:`, `http:`, `mailto:` or `tel:`. Kinds that can run code, such as `javascript:`, are refused.

### Links to headings

A heading's address is its text in lowercase, with a hyphen in place of spaces and punctuation: `## What's new?` is `#what-s-new`. If a page has the same heading twice, the second one ends in `-2`. The easiest way to get it is to open the page, choose the heading in "On this page", and copy the end of the address.

## Images

```md
![The settings screen, with the save button at the bottom](./_images/settings.png)
```

The text in square brackets describes the image for people who can't see it. Keep images in a folder that starts with `_`, near the pages that use them.

Files for download work the same way: `[Example data](./_files/data.csv)`.

Every link to a page, heading or image in your docs is checked, and a broken one stops the build. Links to other websites aren't checked.

## HTML and comments

HTML tags are shown as text. Use [components](./components.md) when Markdown isn't enough.

A comment such as `<!-- check this -->` doesn't appear on the page. It is still in the page's [Markdown version](./reader-features.md#ai-tools), so don't put secrets in one.
