# Docweave

**Focus on your library. Docweave takes care of its documentation website.**

Your users deserve good documentation. That shouldn't leave you with a second project to maintain: a frontend framework to choose and keep up to date, layouts to design, navigation to wire up, search to integrate.

With Docweave you write Markdown in a `docs` folder, next to your code. It generates the whole website.

```text
docs/
  index.md                 /
  guides/
    index.md               /guides
    installation.md        /guides/installation
```

Folders become sections and files become pages. Add a file, and it has an address, a place in the sidebar and an entry in search.

## What you get

- **A finished website.** Navigation, search, code highlighting, a landing page, and light and dark themes, with nothing to set up.
- **No web project.** No framework, no templates and no site code in your repository.
- **Any language, any host.** It works for a library written in anything, and the result is plain files.
- **Mistakes caught early.** A broken link stops the build and names the file.
- **Room to grow.** Callouts, tabs, cards and examples are built in. Themes and plugins are there if you want them.
- **API references from your code.** Everything a TypeScript or Rust package exports gets a page, in the same site and search as your guides.
- **Several libraries in one site.** Each has its own docs folder, sidebar and place in the menu.

## Get started

> **Early version.** Docweave isn't on npm yet, so these commands don't work today. To try it now, clone this repository and run `pnpm install`, `pnpm build` and `pnpm dev`.

Create `docs/index.md`, then run:

```bash
npx docweave dev      # preview while you write
npx docweave build    # write the website to dist
```

**[Read the documentation](https://joatloa.github.io/docweave/)** for everything else. The site is built with Docweave from [this repository's docs folder](docs).
