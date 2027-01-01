---
title: Plan
description: What gets built next, in which order, and what could go wrong.
---

The public [roadmap](../roadmap.md) says what works today and what users can expect. This page has the order and the conditions.

| Release | Promise |
|---|---|
| **v0.1.0** | A complete library website that any host can serve, with several libraries in one site and API references for TypeScript and Rust |
| **v1.0** | Stable contracts, large sites, Python, separate sites that link to each other |

## Next

1. **Try v0.1.0 on real hosts:** GitHub Pages, GitLab Pages, Netlify and S3. The package test only imitates one.
2. **First npm alpha:** `docweave`, `docweave-typescript` and `docweave-rust`. `scripts/pack.mjs` prepares all three.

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

- **How do versions work when libraries release separately?** Building libraries alone avoids the question. A shared site needs an answer before versions are built.

## Risks

- **Scope.** Each language adapter is a project of its own, and follows a compiler that changes.
- **Extensions.** A contract published too early is hard to change.
- **Security.** Pages run on the author's domain. Text is escaped, link types are restricted, and `html` in plugins escapes every value.
- **Install size.** Rolldown, Shiki and the icon sets are large. Split them out if it puts people off.
- **Overlap.** Starlight, Docusaurus and Nextra also build sites from files, but leave the author with a web project.

## Outside facts to watch

Checked on 2027-01-01.

- **TypeScript:** the API in `typescript/sync` is new in 7.1. Only `adapter-typescript/src/extract.ts` uses it.
- **Rust:** rustdoc's JSON needs a nightly toolchain and is at format 61. CI uses `nightly-2026-12-08`.
- **Python:** Griffe 2.5.0 reads code without running it.
- **Name:** `docweave` is free on npm but taken on PyPI.
