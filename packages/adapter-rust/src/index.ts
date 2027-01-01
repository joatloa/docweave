import type { LanguageDefinition, Plugin } from "docweave/plugin";
import { runCargo } from "./cargo.js";
import { extract } from "./extract.js";

const options = {
  /** Features to turn on. Without this, the crate's own settings for docs.rs are used. */
  features: { kind: "list" },
  /** The Rust toolchain that reads the crate. */
  toolchain: { kind: "text" },
  /** A file that `rustdoc` made earlier, for computers without that toolchain. */
  json: { kind: "text" },
} as const;

const rust: LanguageDefinition<typeof options> = {
  name: "rust",
  code: "rust",
  options,
  kinds: {
    module: { title: "Modules", shownAs: "module" },
    struct: { title: "Structs", shownAs: "page" },
    enum: { title: "Enums", shownAs: "page" },
    union: { title: "Unions", shownAs: "page" },
    trait: { title: "Traits", shownAs: "page" },
    function: { title: "Functions", shownAs: "page" },
    macro: { title: "Macros", shownAs: "page" },
    type: { title: "Type aliases", shownAs: "page" },
    constant: { title: "Constants", shownAs: "page" },
    static: { title: "Statics", shownAs: "page" },
    variant: { title: "Variants", shownAs: "member" },
    field: { title: "Fields", shownAs: "member" },
    "associated-type": { title: "Associated types", shownAs: "member" },
    "associated-constant": { title: "Associated constants", shownAs: "member" },
    "required-method": { title: "Required methods", shownAs: "member" },
    method: { title: "Methods", shownAs: "member" },
    implementation: { title: "Trait implementations", shownAs: "line" },
    "re-export": { title: "Re-exports", shownAs: "line" },
  },
  extract: async ({ folder, options }) => extract(await runCargo(folder, options)),
};

const plugin: Plugin = {
  name: "docweave-rust",
  api: 1,
  setup: () => ({ languages: [rust] }),
};
export default plugin;
