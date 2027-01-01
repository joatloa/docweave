# docweave-rust

API references for Rust packages in [Docweave](https://joatloa.github.io/docweave/), which turns a `docs` folder into a documentation website.

```bash
npm install --save-dev docweave-rust
rustup toolchain install nightly
```

```yaml
# docweave.yaml
plugins: [docweave-rust]
reference:
  packages:
    - { language: rust }
```

Everything the package exports then gets a page at `/api`, in the same site and search as your guides. Only reading the crate needs the nightly toolchain. Your crate can stay on any other.

**[Read the guide](https://joatloa.github.io/docweave/writing/api-reference/)** for all settings.
