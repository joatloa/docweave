---
title: YAML and JSON pages
description: The same pages and components, written as data.
icon: braces
---

A page can also be a `.yaml` or `.json` file. This suits pages that are mostly components, and pages that a script writes. For ordinary text, Markdown is easier.

Addresses, settings and order work as in Markdown: `docs/examples.yaml` is the page `/examples`.

## Write one

The page's [settings](./pages.md#settings) are at the top level. `contents` is the list of what is on the page, from top to bottom. It is required.

<Tabs>
  <Tab title="YAML">

  ```yaml title="docs/examples.yaml"
  title: Examples
  contents:
    - type: markdown
      text: |
        Each example is a **complete** program.
    - type: cards
      contents:
        - type: card
          title: First app
          href: ./first-app.md
          text: Build a small service.
  ```

  </Tab>
  <Tab title="JSON">

  ```json title="docs/examples.json"
  {
    "title": "Examples",
    "contents": [
      { "type": "markdown", "text": "Each example is a **complete** program." },
      {
        "type": "cards",
        "contents": [
          {
            "type": "card",
            "title": "First app",
            "href": "./first-app.md",
            "text": "Build a small service."
          }
        ]
      }
    ]
  }
  ```

  </Tab>
  <Tab title="The same in Markdown">

  ```md title="docs/examples.md"
  ---
  title: Examples
  ---

  Each example is a **complete** program.

  <Cards>
    <Card title="First app" href="./first-app.md">Build a small service.</Card>
  </Cards>
  ```

  </Tab>
</Tabs>

Use only one of these: files with the same name have the same address, which is a [conflict](./files-and-folders.md#conflicts).

## Components

Every [component](./components.md) works the same in each format:

| Markdown | YAML and JSON |
|---|---|
| `<Card>` | `type: card` |
| `<PriceTable>`, from a plugin | `type: price-table` |
| `title="First app"` | `title: First app` |
| Content between the tags | `contents:`, or `text:` for Markdown |
| Text between components | `type: markdown` with `text:` |

If a component has both `text` and `contents`, the text comes first. Lists can be real lists: `symbols: [greet, Greeter]`.

In YAML, `text: |` starts a text of several lines. Indent them below it.

## Differences from Markdown pages

These pages have no "Copy MD" button and no Markdown version for [AI tools](./reader-features.md#ai-tools). `llms.txt` links to the page itself.

## Data that isn't a page

A `.yaml` or `.json` file that holds other data, such as an OpenAPI description, needs a name that starts with `_`. Otherwise Docweave takes it for a page and reports that it has no `contents`.
