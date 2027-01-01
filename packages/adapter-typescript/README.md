# docweave-typescript

API references for TypeScript packages in [Docweave](https://joatloa.github.io/docweave/), which turns a `docs` folder into a documentation website.

```bash
npm install --save-dev docweave-typescript
```

```yaml
# docweave.yaml
plugins: [docweave-typescript]
reference:
  packages:
    - { language: typescript }
```

Everything the package exports then gets a page at `/api`, in the same site and search as your guides. The package is read through `exports` in its `package.json`, from its `.d.ts` files, so build it first.

**[Read the guide](https://joatloa.github.io/docweave/writing/api-reference/)** for all settings.
