---
title: YAML and JSON pages
description: The same pages and components, written as data.
icon: braces
---

A page can also be a `.yaml` or `.json` file. Addresses, settings and order work the same way. This suits pages that are mostly components.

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

Every [component](./components.md) works the same in each format:

| Markdown | YAML and JSON |
|---|---|
| `<Card>` | `type: card` |
| `title="First app"` | `title: First app` |
| Content between the tags | `contents:`, or `text:` for Markdown |

A file that holds data and isn't a page, such as an OpenAPI description, needs a name that starts with `_`.
