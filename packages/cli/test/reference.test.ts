import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { SiteOptions } from "@docweave/core";
import type { ApiSymbol, LanguageDefinition } from "@docweave/plugin";
import { afterEach, beforeEach, expect, test } from "vitest";
import { generateSite } from "../src/output/generate.js";
import { loadProject } from "../src/project.js";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "docweave-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

/** A language whose packages are written in the test. The name of a folder is that of a package. */
function language(packages: Record<string, ApiSymbol[]>): LanguageDefinition {
  return {
    name: "toy",
    code: "toy",
    kinds: {
      module: { title: "Modules", shownAs: "module" },
      function: { title: "Functions", shownAs: "page" },
      struct: { title: "Structs", shownAs: "page" },
      method: { title: "Methods", shownAs: "member" },
      impl: { title: "Implementations", shownAs: "line" },
    },
    extract({ folder }) {
      const name = folder.split(/[\\/]/).at(-1)!;
      if (!packages[name]) throw new Error("there is no such package");
      return { name, version: "1.2.3", root: { id: "", name, kind: "module", docs: `About ${name}.`, members: packages[name] }, sources: [] };
    },
  };
}

const CORE: ApiSymbol[] = [
  {
    id: "Runtime",
    name: "Runtime",
    kind: "struct",
    docs: "Runs things. See [`spawn`](symbol:Runtime.spawn) and [hidden](symbol:Secret).\n\n# Examples\n\n```toy\n# not a heading [x](symbol:Runtime)\n```",
    signatures: [["struct Runtime"]],
    members: [
      { id: "Runtime.spawn", name: "spawn", kind: "method", docs: "Starts a [Task](symbol:time.Task).", signatures: [["spawn(task: ", { text: "Task", symbol: "time.Task" }, ", by: ", { text: "Secret", symbol: "Secret" }, ") -> ", { text: "Future", symbol: "Future", package: "std", url: "https://std.example/Future" }]] },
      { id: "Runtime.poke", name: "poke", kind: "method", docs: "HUSH method", visibility: "internal" },
      { id: "Runtime.impl", name: "Clone", kind: "impl", signatures: [["impl Clone for ", { text: "Runtime", symbol: "Runtime" }]] },
    ],
  },
  { id: "html", name: "html", kind: "function", signatures: [["fn html()"]], deprecated: "Use [Runtime](symbol:Runtime)." },
  { id: "Html", name: "Html", kind: "function", signatures: [["fn Html()"]] },
  { id: "Secret", name: "Secret", kind: "struct", docs: "HUSH docs", visibility: "internal", members: [{ id: "Secret.in", name: "HUSHmember", kind: "method" }] },
  {
    id: "time",
    name: "time",
    kind: "module",
    docs: "About time.",
    members: [
      { id: "time.Task", name: "Task", kind: "struct", signatures: [["struct Task"]] },
      { id: "time.Again", name: "Again", kind: "struct", aliasOf: "Runtime" },
    ],
  },
];

const PROJECT = {
  "docweave.yaml": "name: Lib\nreference:\n  packages:\n    - { language: toy, folder: core }",
  "docs/index.md": "[Spawn](symbol:Runtime.spawn) and [Task](symbol:toy:core/time.Task)",
  "docs/guide.md": '---\ntitle: The guide\n---\n<Example symbols="Runtime, Task">\n\n```toy\nx\n```\n\n</Example>',
};

async function build(files: Record<string, string>, packages: Record<string, ApiSymbol[]> = { core: CORE }, options: SiteOptions = { audience: "public" }) {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), text);
  }
  const toy = { setting: { use: "toy", options: {}, line: 1 }, plugin: { name: "toy", api: 1, setup: () => ({ languages: [language(packages)] }) } };
  const { files: output, problems, warnings } = await generateSite(await loadProject(root, { plugins: [toy] }), options);
  const text = (path: string) => String(output.get(path));
  return {
    text,
    json: (path: string) => JSON.parse(text(path)),
    paths: [...output.keys()],
    all: [...output].map(([path, file]) => `${path}\n${typeof file === "string" ? file : ""}`).join("\n"),
    problems: problems.map(({ file, line, message }) => `${file}${line === undefined ? "" : `:${line}`}: ${message}`),
    warnings,
  };
}

test("every symbol has a page, in the site's navigation", async () => {
  const { text, paths, problems, json } = await build(PROJECT);
  expect(problems).toEqual([]);
  expect(paths.filter((path) => /^api.*html$/.test(path)).sort()).toEqual([
    "api/core/function-Html-2/index.html",
    "api/core/function-html/index.html",
    "api/core/index.html",
    "api/core/struct-Runtime/index.html",
    "api/core/time/index.html",
    "api/core/time/struct-Task/index.html",
    "api/index.html",
  ]);
  const page = text("api/core/struct-Runtime/index.html");
  const sidebar = /<aside class="dw-sidebar"[\s\S]*?<\/aside>/.exec(page)![0];
  expect([...sidebar.matchAll(/<summary>([^<]+)/g)].map(([, title]) => title)).toEqual(["core", "Functions", "Structs", "time", "Structs"]);
  expect(text("index.html")).toContain(">API reference</a>");

  // ----- Signatures, with links where something is documented
  expect(page).toContain('<a href="../../../api/core/time/struct-Task/">Task</a>');
  expect(page).toContain('by: Secret) -&gt; <a href="https://std.example/Future">Future</a>');
  expect(page).toContain("<li><code>impl Clone for Runtime</code></li>");

  // ----- Comments, below the headings of the page
  expect(page).toContain('<h3 id="method-spawn">');
  expect(page).toContain('<a href="#method-spawn"><code>spawn</code></a> and hidden.');
  expect(page).toContain('<h2 id="examples">Examples</h2>');
  expect(page).toContain("# not a heading [x](symbol:Runtime)");
  expect(text("api/core/function-html/index.html")).toContain('Use <a href="../../../api/core/struct-Runtime/">Runtime</a>.');

  // ----- Modules list what is in them, under every name
  const module = text("api/core/time/index.html");
  expect(module).toContain('<a href="../../../api/core/struct-Runtime/"><code>Again</code></a>');
  expect(module).toContain("Runs things. See");

  expect(json("_docweave/search.json")).toContainEqual({ route: "/api/core/struct-Runtime", page: "Runtime", id: "method-spawn", heading: "spawn", symbol: "method", text: expect.stringContaining("Starts a Task.") });
  expect(text("llms.txt")).toContain("[time](api/core/time.md)");
  expect(text("llms.txt")).not.toContain("struct-Runtime");
  expect(text("api/core/struct-Runtime.md")).toContain("### spawn\n\n```toy\nspawn(task: Task, by: Secret) -> Future\n```\n\nStarts a [Task](../../api/core/time/struct-Task.md).");
});

test("guides and symbols link to each other", async () => {
  const { text, problems } = await build(PROJECT);
  expect(problems).toEqual([]);
  expect(text("index.html")).toContain('<a href="./api/core/struct-Runtime/#method-spawn">Spawn</a>');
  expect(text("guide/index.html")).toContain('Uses <a href="../api/core/struct-Runtime/"><code>Runtime</code></a>');
  expect(text("api/core/struct-Runtime/index.html")).toMatch(/Used in<\/h2><ul><li><a href="[./]*guide\/">The guide<\/a><\/li><li><a href="[./]*">Home/);
  expect(text("api/core/time/struct-Task/index.html")).toContain("Used in");
  expect(text("api/core/function-html/index.html")).not.toContain("Used in");
});

test("internal symbols leave no trace in the public site", async () => {
  const site = await build(PROJECT);
  expect(site.all).not.toMatch(/HUSH|poke|struct-Secret/);
  // The name itself is part of a public signature, which the author should know.
  expect(site.warnings).toEqual(["toy:core/Secret isn't public, but its name is in the signature of toy:core/Runtime.spawn"]);

  const internal = await build(PROJECT, undefined, { audience: "internal" });
  expect(internal.all).toContain("HUSH method");
  expect(internal.text("api/core/struct-Runtime/index.html")).toContain('struct-Secret/">Secret</a>');
  expect(internal.warnings).toEqual([]);

  const linked = await build({ ...PROJECT, "docs/index.md": "[x](symbol:Secret)" });
  expect(linked.problems).toEqual(['index.md: There is no API symbol called "Secret"']);
});

test("the export has every symbol with its address", async () => {
  const { version, packages } = (await build(PROJECT)).json("_docweave/api.json");
  expect(version).toBe(1);
  expect(packages[0]).toMatchObject({ name: "core", version: "1.2.3", language: "toy", id: "toy:core", route: "/api/core" });
  expect(packages[0].members[0].members[0]).toMatchObject({ id: "toy:core/Runtime.spawn", route: "/api/core/struct-Runtime", anchor: "method-spawn" });
  expect(packages[0].members.at(-1).members[1]).toEqual({ id: "toy:core/time.Again", name: "Again", kind: "struct", aliasOf: "toy:core/Runtime" });
});

test("packages in different libraries link to each other", async () => {
  const net: ApiSymbol[] = [
    { id: "Client", name: "Client", kind: "struct", signatures: [["struct Client(", { text: "Runtime", symbol: "Runtime", package: "core", url: "https://elsewhere.example" }, ", ", { text: "Foo", symbol: "Foo", package: "foo" }, ")"]] },
    { id: "Runtime", name: "Runtime", kind: "function" },
  ];
  const files = {
    "docweave.yaml": "libraries: [a, b]",
    "docs/index.md": "[x](symbol:toy:net/Client)",
    "a/docweave.yaml": "reference: { packages: [{ language: toy, folder: core }] }",
    "b/docweave.yaml": "reference:\n  address: symbols\n  external: { foo: https://foo.example/docs }\n  packages: [{ language: toy, folder: net, address: client }]",
  };
  const { text, problems } = await build(files, { core: CORE, net });
  expect(problems).toEqual([]);
  const page = text("b/symbols/client/struct-Client/index.html");
  expect(page).toContain('<a href="../../../../a/api/core/struct-Runtime/">Runtime</a>, <a href="https://foo.example/docs">Foo</a>');
  expect(text("index.html")).toContain('href="./b/symbols/client/struct-Client/"');
  expect((await build({ "docs/index.md": "[x](symbol:Runtime)" }, { core: CORE, net })).problems).toEqual([
    'index.md: "Runtime" can be several API symbols. Write one of: "toy:core/Runtime", "toy:net/Runtime"',
  ]);
});

test("an author can arrange the reference, and write the page of a module", async () => {
  const files = {
    ...PROJECT,
    "docs/api/layout.yaml": "title: Symbols\ntab: true",
    "docs/api/core/index.md": "My own [Runtime](symbol:Runtime)",
    "docs/api/extra.md": "More",
  };
  const { text, problems } = await build(files);
  expect(problems).toEqual([]);
  expect(text("index.html")).toContain(">Symbols</a>");
  expect(text("api/core/index.html")).toContain("My own");
  expect(text("api/core/struct-Runtime/index.html")).toContain("Extra");
});

test("mistakes are reported where the author can fix them", async () => {
  const problemsOf = async (yaml: string, page = "") => (await build({ "docweave.yaml": yaml, "docs/index.md": page })).problems;
  expect(await problemsOf("reference:\n  packages:\n    - { language: cobol }")).toEqual([expect.stringMatching(/^docweave.yaml:3: No plugin reads "cobol"/)]);
  expect(await problemsOf("reference:\n  packages:\n    - { language: toy, folder: gone }")).toEqual(['docweave.yaml:3: The API in "gone" couldn\'t be read: there is no such package']);
  expect(await problemsOf("reference:\n  packages:\n    - { language: toy, folder: core, options: { x: 1 } }")).toEqual(['docweave.yaml:3: "toy" has no "x" option']);
  expect(await problemsOf("reference:\n  packages: [{ language: toy, folder: core }, { language: toy, folder: core }]")).toEqual([expect.stringContaining('Two packages have the address "api/core"')]);
  expect(await problemsOf("reference: {}")).toEqual([expect.stringContaining('"reference" needs `packages`')]);
  expect(await problemsOf("", "[x](symbol:Runtime)")).toEqual([expect.stringContaining("needs an API reference, and this site has none")]);
});

test("names and comments in code can't add HTML or unsafe links", async () => {
  const bad = `"'><script>hacked()</script>`;
  const symbol = { id: bad, name: bad, kind: "struct", docs: `${bad} [x](javascript:hacked()) <img src=x onerror=hacked()>`, deprecated: bad, signatures: [[bad, { text: bad, symbol: "x", package: "y", url: "javascript:hacked()" }]], members: [{ id: "m", name: bad, kind: "method", docs: bad }] };
  const { text, paths, problems } = await build({ "docweave.yaml": PROJECT["docweave.yaml"], "docs/index.md": "" }, { core: [symbol] });
  expect(problems).toEqual([]);
  const pages = paths.filter((path) => path.endsWith(".html"));
  expect(pages.length).toBeGreaterThan(3);
  for (const page of pages) expect(text(page)).not.toMatch(/<script>hacked|<img src=x|href="javascript:/);
});
