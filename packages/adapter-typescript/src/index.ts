import type { LanguageDefinition, Plugin } from "docweave/plugin";
import { extract } from "./extract.js";

const options = {
  /** Files to read instead of those in `package.json`, such as `src/index.ts` or `plugin=src/plugin.ts`. */
  entries: { kind: "list" },
} as const;

const typescript: LanguageDefinition<typeof options> = {
  name: "typescript",
  code: "ts",
  options,
  kinds: {
    module: { title: "Entry points", shownAs: "module" },
    namespace: { title: "Namespaces", shownAs: "module" },
    function: { title: "Functions", shownAs: "page" },
    class: { title: "Classes", shownAs: "page" },
    interface: { title: "Interfaces", shownAs: "page" },
    type: { title: "Types", shownAs: "page" },
    enum: { title: "Enums", shownAs: "page" },
    variable: { title: "Variables", shownAs: "page" },
    constructor: { title: "Constructor", shownAs: "member" as const },
    call: { title: "Calling it", shownAs: "member" },
    property: { title: "Properties", shownAs: "member" },
    method: { title: "Methods", shownAs: "member" },
    member: { title: "Members", shownAs: "member" },
  },
  extract: ({ folder, options: { entries } }) => extract(folder, entries),
};

const plugin: Plugin = {
  name: "docweave-typescript",
  api: 1,
  setup: () => ({ languages: [typescript] }),
};
export default plugin;
