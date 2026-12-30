---
title: Markdown guide
label: Markdown
description: Everything you need to format text, with examples to copy.
icon: type
---

Markdown is plain text with a few symbols for formatting. If you know it already, only [code blocks](#code-blocks) and [what isn't supported](#not-supported) have something new for you.

## Paragraphs and line breaks

Leave an empty line between paragraphs. A single new line doesn't start a new one, so you can break long lines where you like. To force a line break, end the line with a backslash.

```md
This is one paragraph,
written on two lines.

This is another.\
This starts on a new line.
```

## Emphasis

| Write | Get |
|---|---|
| `**important**` | **important** |
| `*slightly different*` | *slightly different* |
| `~~no longer true~~` | ~~no longer true~~ |
| `` `code` `` | `code` |

Use code formatting for anything readers type or see on a screen, such as a command, file name or setting.

## Headings

```md
## A section
### A part of it
```

Start with `##`, since the page's title is already the main heading. Second and third level headings are listed in "On this page". Don't skip a level, and keep headings short: they are also what readers search for.

## Lists

```md
- Apples
- Pears
  - Indent with two spaces for a list inside

1. First do this
2. Then do that
```

- Apples
- Pears
  - Indent with two spaces for a list inside

1. First do this
2. Then do that

For longer instructions, try the [Steps](./components.md#steps) component.

## Links and images

```md
[Text of the link](./pages.md)
![Description of the image](./_images/screen.png)
```

A web address on its own becomes a link too. [Writing pages](./pages.md#links) explains links between pages and how they are checked.

## Quotes and lines

```md
> Somebody else's words.

---
```

> Somebody else's words.

To make a note stand out, use a [Callout](./components.md#callout) instead of a quote.

## Tables

```md
| Plan | Price |
|---|---:|
| Free | 0 |
| Team | 12 |
```

| Plan | Price |
|---|---:|
| Free | 0 |
| Team | 12 |

The second line separates the header from the rows. A colon sets the alignment: `:---` left, `:---:` centre, `---:` right. Write `\|` for a vertical line inside a cell. On small screens, a wide table scrolls by itself.

## Code blocks

Put three backticks before and after the code. Name the language after the first three, and Docweave colours the code. `title` shows a file name:

````md
```js title="hello.js"
console.log("Hello");
```
````

```js title="hello.js"
console.log("Hello");
```

Most languages work, with their usual names: `js`, `ts`, `python`, `rust`, `go`, `java`, `bash`, `json`, `yaml`, `html`. A name that isn't known is no mistake: the code is shown without colours. Readers can copy every block with one click.

To show code that itself contains three backticks, use four around it.

## Show a symbol as it is

A backslash turns off a symbol's meaning: `\*` shows an asterisk.

## Not supported

| Feature | Use instead |
|---|---|
| HTML tags | [Components](./components.md). HTML is shown as text |
| Imports and `{code}` from MDX | [Components](./components.md) or [your own blocks](../extending/blocks.md) |
| Footnotes and task lists | A link, or an ordinary list |
| Diagrams and formulas | A [plugin](../extending/plugins.md) or an image |
