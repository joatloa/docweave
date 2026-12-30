---
title: Plan
description: What gets built next, in which order, and what could go wrong.
---

The public [roadmap](../roadmap.md) says what works today and what users can expect. This page has the order and the conditions.

| Release | Promise |
|---|---|
| **v0.1.0** | A complete library website that any host can serve, with several libraries in one site and API references for TypeScript and Rust |
| **v1.0** | Stable contracts, large sites, Python, separate sites that link to each other |

The first npm alpha waits until it can show a real library's API reference inside its website. That is the clearest difference from other site generators.

## Next

1. **Several libraries, first half.** Read several docs folders and plan their routes, as the [project model](./project-model.md#what-it-changes-in-the-code) describes. This comes first because reference pages are placed per library.
2. **API model,** tested against one real TypeScript library and one real Rust library at the same time.
3. **Several libraries, second half.** The library menu, search labels and links between libraries.
4. **First npm alpha,** tested on GitHub Pages, GitLab Pages, Netlify and S3.

## v0.1.0

- Several libraries in one site
- API model, and `languages` in the plugin contract
- TypeScript and Rust adapters, as first-party plugins
- Reference pages, type links and symbol search
- Links between guides, examples and symbols in both directions
- Links to external docs, and machine-readable exports
- "Edit this page" links, and a block for terminal output
- Accordion, statistics, logo wall and announcement blocks, as they are needed

**Done when** a real open-source library in each language has no missing public symbols and no broken type links, a two-library project builds one site with checked links between them, and adding an adapter needs no change to the core.

## v1.0

- `--library`, to publish one library as its own site
- Links between separate projects, through their manifests
- Python adapter
- Interactive type explorer, and relationships across packages
- Rebuilding only what changed
- Several versions side by side, as separate builds and never folders in `docs/`
- Redirects, with pages naming their own old addresses
- `init`, a JSON Schema for editors, and a program that doesn't need Node
- Plugins by other people, as proof of the contract, which is then declared stable
- Considered: providers that open examples in StackBlitz, CodeSandbox, Replit or JupyterLite

**Done when** a 1,000-page site updates in under a second in `dev`, old addresses keep working after a move, and plugins made outside this repository use every part of the contract.

## Later, if there is demand

- Go, Java, C# and C/C++ adapters, from anyone
- Running examples in the page, as optional plugins
- A blog with RSS
- Named audiences, and internal parts of a page

## Open questions

- **Should `unlisted` leave `visibility`** and become `listed: false`? It is [not an audience](./project-model.md#audiences), and changing it is cheap only before the first alpha.
- **How do versions work when libraries release separately?** Building libraries alone avoids the question. A shared site needs an answer before versions are built.

## Risks

- **Scope.** v0.1 includes two language adapters, and each is a project of its own.
- **Extensions.** A contract published too early is hard to change.
- **Security.** Pages run on the author's domain. Text is escaped, link types are restricted, and `html` in plugins escapes every value.
- **Install size.** Rolldown, Shiki and the icon sets are large. Split them out if it puts people off.
- **Overlap.** Starlight, Docusaurus and Nextra also build sites from files, but leave the author with a web project.

## Outside facts to watch

Checked on 2026-12-30.

- **TypeScript:** TypeDoc 0.28.20 supports TypeScript up to 6.0, while the current version is 7.1.2 with a new compiler API. Test both routes.
- **Rust:** rustdoc JSON appears to still need a nightly toolchain, and its format changes. Pin a version.
- **Python:** Griffe 2.5.0 reads code without running it.
- **Name:** `docweave` is free on npm but taken on PyPI.
