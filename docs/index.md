---
title: Readme
label: Readme
template: landing
---

Good documentation shouldn't make you responsible for a second project. Docweave turns a `docs` folder into a **complete website** for your library: you write the pages, and it takes care of design, navigation and search. There is **no frontend framework to choose, and no website code to maintain**.

<Tabs>
  <Tab title="Your files">

  ```text
  docweave.yaml
  docs/
    index.md
    guides/
      installation.md
  ```

  </Tab>
  <Tab title="Your website">

  ```text
  /
  /guides
  /guides/installation
  ```

  </Tab>
</Tabs>

<Callout type="warning">
Docweave is an early version and isn't published yet. See [what works today](./roadmap.md).
</Callout>

## Features

<Cards>
  <Card title="Add a file, get a page." href="./writing/files-and-folders.md">Addresses and the sidebar come from your folders.</Card>
  <Card title="Any language.">It needs only your docs, so it works for a library written in anything.</Card>
  <Card title="Any host." href="./getting-started/publishing.md">The result is plain files. No server, no service, no account.</Card>
  <Card title="Components." href="./writing/components.md">Callouts, tabs, cards and steps, with no imports.</Card>
  <Card title="Search built in.">Press Ctrl K. There is nothing to sign up for.</Card>
  <Card title="Mistakes are explained.">Broken links and misspelled tags stop the build, with the file and line.</Card>
  <Card title="Ready for AI tools.">Every page has a Markdown version, listed in an llms.txt.</Card>
  <Card title="Open to change." href="./extending/plugins.md">Set the theme, add blocks, or replace parts of the page.</Card>
  <Card title="Fast by default.">Pages are plain HTML and work without JavaScript.</Card>
</Cards>
