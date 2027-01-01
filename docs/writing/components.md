---
description: Tags for callouts, tabs, cards, steps, terminals, examples and more.
icon: blocks
---

Components are tags for things Markdown can't do. You can use them in any page, between paragraphs, with nothing to import.

```md
<Callout type="info" title="Did you know?">
Markdown works **inside** a component.
</Callout>
```

A component has an opening tag, options, content and a closing tag. Options are always `name="value"`. One without content closes itself: `<Button ... />`.

| Component | Use it to |
|---|---|
| [Callout](#callout) | Make a note or warning stand out |
| [Tabs](#tabs) | Show alternatives, such as package managers |
| [Cards](#cards) | Offer a choice of pages |
| [Steps](#steps) | Explain something in order |
| [Button](#button) | Lead to one important page |
| [Accordion](#accordion) | Answer questions that only some readers have |
| [Terminal](#terminal) | Show commands with what they print |
| [Example](#example) | Show code with its result |
| [Stats, logos and announcements](#for-a-homepage) | Introduce your project on a homepage |

## Callout

<Callout type="info">Something useful to know.</Callout>
<Callout type="success">Something that worked, or a good way to do it.</Callout>
<Callout type="warning" title="Before you upgrade">Read the changelog first.</Callout>
<Callout type="danger">Something that can lose data.</Callout>

```md
<Callout type="warning" title="Before you upgrade">
Read the changelog first.
</Callout>
```

| Option | Value |
|---|---|
| `type` | `info`, `success`, `warning` or `danger`. The default is `info` |
| `title` | A heading for the callout. Optional |

Use them sparingly. If everything stands out, nothing does.

## Tabs

<Tabs>
  <Tab title="npm">

  ```bash
  npm install my-library
  ```

  </Tab>
  <Tab title="Cargo">

  ```bash
  cargo add my-library
  ```

  </Tab>
</Tabs>

````md
<Tabs>
  <Tab title="npm">

  ```bash
  npm install my-library
  ```

  </Tab>
  <Tab title="Cargo">

  ```bash
  cargo add my-library
  ```

  </Tab>
</Tabs>
````

| Option of `Tab` | Value |
|---|---|
| `title` | The name of the tab. Required |
| `icon` | An [icon](../reference/docweave-file.md#icons) beside it. Optional |

`Tabs` has no options and can contain only `Tab`. Readers see one tab at a time, so don't hide something there that everybody needs.

## Cards

<Cards>
  <Card title="Pages" icon="file-text" href="./pages.md">How to write a page.</Card>
  <Card title="YAML and JSON" icon="braces" href="./data-pages.md">The same components as data.</Card>
</Cards>

```md
<Cards>
  <Card title="Pages" icon="file-text" href="./pages.md">How to write a page.</Card>
  <Card title="YAML and JSON" icon="braces" href="./data-pages.md">The same components as data.</Card>
</Cards>
```

| Option of `Card` | Value |
|---|---|
| `title` | The name on the card. Required |
| `href` | Makes the whole card a link. Optional |
| `icon` | An [icon](../reference/docweave-file.md#icons). Optional |

`Cards` has no options and can contain only `Card`.

## Steps

<Steps>
  <Step title="Install">Add the package.</Step>
  <Step title="Import">Use it in your code.</Step>
</Steps>

```md
<Steps>
  <Step title="Install">Add the package.</Step>
  <Step title="Import">Use it in your code.</Step>
</Steps>
```

`Steps` can contain only `Step`, and each needs a `title`. Steps are numbered for you, and their titles are listed in "On this page". They can hold anything, including code blocks and callouts.

## Button

<Button label="Get started" href="../getting-started/installation.md" />
<Button label="Read the roadmap" href="../roadmap.md" variant="secondary" />

```md
<Button label="Get started" href="../getting-started/installation.md" />
<Button label="Read the roadmap" href="../roadmap.md" variant="secondary" />
```

| Option | Value |
|---|---|
| `label` | The text. Required |
| `href` | Where it leads. Required |
| `variant` | `primary` or `secondary`. The default is `primary` |

A button has no content, so close it with `/>`.

## Accordion

<Accordion>
  <AccordionItem title="Does it work offline?">Yes. Everything is in your site.</AccordionItem>
  <AccordionItem title="Can I open more than one?">Yes, each opens by itself.</AccordionItem>
</Accordion>

```md
<Accordion>
  <AccordionItem title="Does it work offline?">Yes. Everything is in your site.</AccordionItem>
  <AccordionItem title="Can I open more than one?">Yes, each opens by itself.</AccordionItem>
</Accordion>
```

| Option of `AccordionItem` | Value |
|---|---|
| `title` | The line that is always shown. Required |
| `open` | Shows the content from the start. Optional |

## Terminal

<Terminal>

```
$ npm install my-library
added 1 package
$ npx my-library --version
1.0.0
```

</Terminal>

````md
<Terminal>

```
$ npm install my-library
added 1 package
$ npx my-library --version
1.0.0
```

</Terminal>
````

A line that starts with `$ ` is a command, and everything else is what it prints. The button copies only the commands. A command that ends with `\` goes on in the next line. `title` replaces the word "Terminal".

## Example

An example shows code along with what it does. Text describes it, code blocks are its files, and a code block marked `output` is what it prints. Every part is optional.

<Example title="Insert text safely" symbols="html">

Values can't add HTML of their own.

```js title="safe.js"
console.log(html`<p>${"<b>Hi</b>"}</p>`.toString());
```

```output
<p>&lt;b&gt;Hi&lt;/b&gt;</p>
```

</Example>

````md
<Example title="Insert text safely" symbols="html">

Values can't add HTML of their own.

```js title="safe.js"
console.log(html`<p>${"<b>Hi</b>"}</p>`.toString());
```

```output
<p>&lt;b&gt;Hi&lt;/b&gt;</p>
```

</Example>
````

| Option | Value |
|---|---|
| `title` | A name for the example |
| `symbols` | The parts of your API that it uses, separated by commas. They are links if your site has an [API reference](./api-reference.md#link-to-it) |
| `playground` | A link to a place where readers can run it, such as a StackBlitz or Replit project |

An example can contain only Markdown, not other components. Docweave doesn't run the code, so check the output yourself.

## For a homepage

<Announcement label="Version 2 is out" href="../roadmap.md" />

<Stats>
  <Stat value="2 ms" label="to start" />
  <Stat value="0" label="dependencies" />
</Stats>

<Logos>
  <Logo name="GitHub" icon="brand:github" href="https://github.com" />
  <Logo name="Rust" icon="brand:rust" />
</Logos>

```md
<Announcement label="Version 2 is out" href="../roadmap.md" />

<Stats>
  <Stat value="2 ms" label="to start" />
  <Stat value="0" label="dependencies" />
</Stats>

<Logos>
  <Logo name="GitHub" icon="brand:github" href="https://github.com" />
  <Logo name="Rust" icon="brand:rust" />
</Logos>
```

| Component | Options |
|---|---|
| `Announcement` | `label` and `href`, both required |
| `Stat` | `value` and `label`, both required |
| `Logo` | `name` is required. Add an `icon` or an `image`, and an `href` if it is a link |

`Stats` can contain only `Stat`, and `Logos` only `Logo`. An `image` replaces the name, so it should show it.

## Rules

- **Start a tag on its own line,** or directly after another tag. In a sentence, text like Vec<String> is left alone.
- **Capitals matter.** `<Callout>` is a component, and `<callout>` is only text.
- **Close every tag,** in the right order.
- **Put quotes around values.** Use single quotes if the value contains double ones: `title='Say "hi"'`.
- **Leave an empty line** before and after a code block inside a tag, as in the examples. You can indent the content.
- **Tags inside code are left alone,** so you can write about them.

A mistake, such as a misspelled tag or option, stops the build and shows its line number.

If you need something else, [write your own](../extending/blocks.md).
