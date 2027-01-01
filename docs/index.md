---
title: Readme
label: Readme
template: landing
---

Good documentation shouldn't make you responsible for a second project. Write Markdown in a `docs` folder, and Docweave turns it into a **complete website** for your library.

<Callout type="warning">
Docweave is an early version and isn't published yet. See [what works today](./roadmap.md).
</Callout>

## Your folders are your site

```text
docs/
  index.md                 /
  guides/
    index.md               /guides
    installation.md        /guides/installation
```

Add a file, and it has an address, a place in the sidebar and an entry in search. There is no page list to maintain.

## Three steps

<Steps>
  <Step title="Write">Create `docs/index.md`. Plain [Markdown](./writing/markdown.md) is enough.</Step>
  <Step title="Preview">Run `npx docweave dev` and see each change as you save.</Step>
  <Step title="Publish">Run `npx docweave build` and put the result on [any static host](./getting-started/publishing.md).</Step>
</Steps>

## What you get

<Cards>
  <Card title="A finished design" icon="layout-dashboard" href="./writing/reader-features.md">Navigation, search, code highlighting, and light and dark themes.</Card>
  <Card title="No web project" icon="feather">No framework or site code, for a library in any language.</Card>
  <Card title="API reference" icon="code-xml" href="./writing/api-reference.md">A page for everything your TypeScript or Rust code exports.</Card>
  <Card title="Mistakes caught early" icon="shield-check" href="./reference/troubleshooting.md">A broken link or misspelled tag stops the build and names the line.</Card>
  <Card title="Components" icon="blocks" href="./writing/components.md">Callouts, tabs, cards, steps and examples, with no imports.</Card>
  <Card title="Ready for AI tools" icon="bot" href="./writing/reader-features.md#ai-tools">A Markdown copy of each page, and an llms.txt that lists them.</Card>
  <Card title="Room to grow" icon="puzzle" href="./extending/plugins.md">Set the theme, add your own blocks or change parts of the page.</Card>
</Cards>
