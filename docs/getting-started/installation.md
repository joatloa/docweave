---
description: Create a site and preview it on your computer.
icon: download
---

<Callout type="warning" title="Not published yet">
`npx docweave` doesn't work until the first release. To try Docweave now, clone the repository and run `pnpm install`, `pnpm build` and `pnpm dev`.
</Callout>

You need [Node](https://nodejs.org) 22.12 or newer. Your library can be written in any language.

<Steps>
  <Step title="Write the homepage">
    Create `docs/index.md` in your project:

    ```md title="docs/index.md"
    ---
    title: My library
    ---

    Start with [installation](./guides/installation.md).
    ```
  </Step>
  <Step title="Add a page">
    Create the page it links to. The folder becomes a section in the sidebar.

    ```md title="docs/guides/installation.md"
    Run this command:
    ```
  </Step>
  <Step title="Preview it">
    ```bash
    npx docweave dev
    ```

    Open `http://localhost:4000`. The page updates when you save a file.
  </Step>
  <Step title="Name your site">
    Create `docweave.yaml` next to the `docs` folder. Everything in it is optional.

    ```yaml title="docweave.yaml"
    name: My library
    description: A small runtime for reliable services.
    repository: https://github.com/example/my-library
    ```
  </Step>
</Steps>

Next, read how [files and folders](../writing/files-and-folders.md) become a website, or [publish it](./publishing.md).
