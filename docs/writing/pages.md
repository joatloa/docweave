---
title: Writing pages
label: Pages
description: Settings, links and images.
icon: file-text
---

A page is a Markdown file. Its settings go between two `---` lines at the top, and all of them are optional:

```md
---
title: Signing in with OAuth
label: OAuth
icon: key-round
---

Users can sign in with another account.
```

## Settings

| Setting | Purpose |
|---|---|
| `title` | The main heading and browser title. Taken from the file name if missing. |
| `label` | A shorter name for the sidebar. |
| `description` | A summary, shown under the heading and in search engines. |
| `icon` | An [icon](../reference/docweave-file.md#icons) for the sidebar. |
| `template` | `doc` has a sidebar and is the default. `page` is one column. `landing` sits beside the [introduction panel](../reference/layout-file.md#introduction-panel). |
| `visibility` | Who can see the page. |
| `tab` | `true` gives a page directly inside `docs` its own header tab. |

A folder can set `template` and `visibility` for all its pages. A page's own setting wins.

## Visibility

| Value | Result |
|---|---|
| `public` | Shown everywhere. The default. |
| `unlisted` | Has an address, but isn't in the sidebar or search. |
| `internal` | Only in sites built with `--internal`. |
| `private` | Never built. |

`docweave dev` shows all of them, so you can work on private pages. If a folder and a page disagree, the stricter value wins.

To publish one site for users and another for your team, see [internal docs](./internal-docs.md).

## Links and images

Link to the file, relative to the current page. These links also work when reading the files on GitHub or GitLab:

```md
[Installation](./installation.md)
[A heading](./installation.md#requirements)
![Diagram](./_images/diagram.png)
```

A link to a missing page, heading or image stops the build.

## HTML

HTML tags are shown as text. Use [components](./components.md) when Markdown isn't enough.
