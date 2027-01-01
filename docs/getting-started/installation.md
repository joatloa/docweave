---
description: Create a site and preview it on your computer.
icon: download
---

This page takes you from nothing to a small working site.

<Callout type="warning" title="Early version">
This is 0.1.0-alpha.0, the first release. Settings and plugins can still change before 1.0.
</Callout>

## Requirements

You need [Node](https://nodejs.org) 22.12 or newer. Node is the program that runs Docweave. Your library can be written in any language, and your readers need nothing but a browser.

To see which version you have, open a terminal and run:

```bash
node --version
```

If the command isn't found, or the number is lower, install the current version from the Node website.

There is nothing else to install. `npx docweave` downloads Docweave the first time you use it.

## Create your site

<Steps>
  <Step title="Write the homepage">
    In your project, create a folder called `docs` with a file called `index.md`:

    ```md title="docs/index.md"
    ---
    title: My library
    ---

    Start with [installation](./guides/installation.md).
    ```

    The part between the `---` lines holds the page's settings. The text of the page is below it.
  </Step>
  <Step title="Add a page">
    Create the page that the homepage links to. The `guides` folder becomes a section in the sidebar.

    ```md title="docs/guides/installation.md"
    Run this command to install My library.
    ```

    This page has no title, so Docweave uses the file's name: "Installation".
  </Step>
  <Step title="Preview it">
    Run this in the folder that contains `docs`:

    ```bash
    npx docweave dev
    ```

    Open `http://localhost:4000`. Only you can see this preview. It updates when you save a file, and lists any mistakes at the end of the page. Press Ctrl+C in the terminal to stop it.
  </Step>
  <Step title="Name your site">
    Create `docweave.yaml` next to the `docs` folder, not inside it. Everything in it is optional.

    ```yaml title="docweave.yaml"
    name: My library
    description: A small runtime for reliable services.
    repository: https://github.com/example/my-library
    ```
  </Step>
</Steps>

## If something goes wrong

| What you see | What to do |
|---|---|
| `There is no docs folder at …` | Run the command in the folder that contains `docs`, or add that folder's path to the command |
| `There are no pages here` | Create `docs/index.md` |
| `Couldn't start the server: … EADDRINUSE` | Another program uses port 4000. Add `--port 4001` and open that address |

[Troubleshooting](../reference/troubleshooting.md) explains the other messages.

## Run it from source

To try changes that aren't released yet, you also need [Git](https://git-scm.com) and [pnpm](https://pnpm.io). Download and build Docweave once:

```bash
git clone https://github.com/joatloa/docweave
cd docweave
pnpm install
pnpm build
```

`pnpm dev` now previews Docweave's own documentation. To use it for your project, stay in this folder and give the path to yours:

```bash
pnpm docweave dev ../my-library
```

Wherever these docs say `npx docweave`, use `pnpm docweave` and end the command with that path.

## Next steps

- Learn how [files and folders](../writing/files-and-folders.md) become addresses and menus.
- Learn to format text in the [Markdown guide](../writing/markdown.md).
- [Publish your site](./publishing.md) when it is ready.
