---
title: What readers get
label: Reader features
description: Search, light and dark, shortcuts and AI tools, all without setup.
icon: sparkles
---

Every site has these features. There is nothing to turn on, and no account or outside service is involved.

## Search

Readers press Ctrl+K, or ⌘K on a Mac, or choose the search button. Each page is one result, with the places in it that match below its name. Matching words are underlined, and choosing a place leads straight to it.

| Key | Does |
|---|---|
| Ctrl+K or ⌘K | Opens search |
| ↑ and ↓ | Move through the results |
| Enter | Opens the marked result |
| Esc | Closes search |

Search finds words in titles, descriptions, headings, text and code. The beginning of a word is enough, and so is a part of a name in code: "session" finds `revokeSession`. A page has to contain every word, though not all in one place. If nothing does, search looks for similar words, which helps with typing mistakes. It runs in the reader's browser, so nobody else sees what they type.

In an [API reference](./api-reference.md), the exact name of a symbol comes first. On a site with [several libraries](./libraries.md), results from the one the reader is in do.

To make your pages easy to find, use the words your readers would use, especially in headings. Unlisted pages are never in search, and neither are private and internal ones on your public site.

## Navigation

- **The sidebar** shows the current tab's pages. If it has more than four sections, they open one at a time.
- **"On this page"** lists the second and third level headings, and marks where the reader is.
- **Previous and next** links follow the order of the sidebar.
- **"Edit this page"** leads to the page's file, if you [set where](../reference/docweave-file.md#edit-links).
- **In a tab with more than 300 pages,** the sidebar shows the part around the current page.
- **On small screens,** all of this moves into a menu.

## Page not found

An address that doesn't exist shows a page with a way home and a search button, and a different message on each visit. A plugin can replace its text through the [`not-found` region](../extending/regions-and-hooks.md#regions).

## Light and dark

The site follows the reader's device. A button switches between the two, and the choice is remembered in that browser. To change the colours of either, see [Theme](../extending/theme.md).

## Copy buttons

Code blocks have a button that copies the code. Pages written in Markdown have a "Copy MD" button beside the title, which copies the whole page. This is handy for pasting it into a chat with an AI tool.

## AI tools

- **Every Markdown page is also published as text.** The page `/guides/auth` is at `/guides/auth.md` too.
- **`llms.txt` lists the public pages** with their descriptions, following [a proposal](https://llmstxt.org) that AI tools can read. A good `description` on each page makes this list useful.

To write your own `llms.txt`, put it in `docs/_public`.

<Callout type="warning">
The text version is your file as you wrote it, including its settings and comments. Don't write anything there that readers shouldn't see.
</Callout>

## Accessibility and speed

- Pages are complete without JavaScript. Only extras need it, such as search, switching tabs and copy buttons.
- Menus, tabs and search work with a keyboard.
- Readers who ask their device for less motion see no animations.
- Nothing is loaded from other servers, unless you or a plugin add it. Fonts are part of your site.
- The search index is downloaded only when someone searches.
- In Chrome, Edge and similar browsers, a page starts to load when the pointer rests on its link. Moving over many links doesn't load them all.

You can help too: [describe your images](./pages.md#images), write link texts that make sense by themselves, and keep headings in order.
