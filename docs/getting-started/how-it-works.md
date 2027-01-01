---
title: How Docweave works
label: How it works
description: What Docweave does, what you write, and what you get. No experience needed.
icon: lightbulb
---

Docweave turns a folder of text files into a documentation website. You write the text. Docweave makes everything around it: the design, the menus, the search and the links between pages.

## From a folder to a website

<Diagram title="You write the files with strong outlines. Docweave does the rest">

```mermaid
flowchart LR
  subgraph write["You write"]
    pages["<b>docs/</b><br/>your pages"]:::yours
    config["<b>docweave.yaml</b><br/>name, colours, links"]:::yours
  end
  pages & config --> check{"Docweave<br/>checks it"}
  check -->|all good| site["<b>dist/</b><br/>your website"]
  check -->|a mistake| fix["Tells you which<br/>file to fix"]
```

</Diagram>

<Steps>
  <Step title="You write files">
    Each page is a text file in a folder called `docs`. Most pages are written in [Markdown](../writing/markdown.md), which is plain text with a few symbols for headings, lists and links.
  </Step>
  <Step title="Docweave reads the folder">
    A file becomes a page, and a folder becomes a section. The file `docs/guides/login.md` gets the address `/guides/login`.
  </Step>
  <Step title="Docweave checks your work">
    It looks for broken links, misspelled settings and missing images, and tells you which file to fix.
  </Step>
  <Step title="You get a website">
    The result is a folder of ordinary web files. Put it on [almost any web host](./publishing.md).
  </Step>
</Steps>

## What is in a project

```text
my-library/
  docweave.yaml        what the site is: its name, colours and links (optional)
  docs/
    index.md           the homepage
    layout.yaml        how this folder is shown (optional)
    guides/
      installation.md  a page
  dist/                the finished website, made by Docweave
```

| You want to change | Edit |
|---|---|
| What a page says, or its title | [The page itself](../writing/pages.md) |
| The order of pages, or a section's name | [`layout.yaml`](../reference/layout-file.md) in that folder |
| The site's name, logo, colours or links | [`docweave.yaml`](../reference/docweave-file.md) |

Never edit `dist`. Every build replaces it.

## What you need to know

**To write pages,** only some Markdown. The [Markdown guide](../writing/markdown.md) has everything on one page.

**To run Docweave,** how to open a terminal and type a command. [Installation](./installation.md) shows each one.

**To customise the site,** often nothing more. Colours, fonts and sizes are [settings](../extending/theme.md). CSS and JavaScript are only for those who want to go further.

## Is it right for your project?

Docweave suits documentation for a library, tool or framework in any programming language. It isn't a general website builder, a blog, an online editor or a hosting service.

It can also make [API reference pages](../writing/api-reference.md) from TypeScript and Rust code. The [roadmap](../roadmap.md) shows what works and what is coming.

If a word is new to you, look in the [glossary](../reference/glossary.md).
