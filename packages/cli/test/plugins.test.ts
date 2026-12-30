import { execFile, spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import type { Visibility } from "@docweave/core";
import { type Contributions, defineBlock, html, raw } from "@docweave/plugin";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { generate } from "../src/output/generate.js";
import { loadProject } from "../src/project.js";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "docweave-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

async function write(files: Record<string, string>): Promise<void> {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), text);
  }
}

const isPublic = (visibility: Visibility) => visibility === "public" || visibility === "unlisted";

/** Builds in memory with plugins given as what their \`setup\` returns. */
async function build(files: Record<string, string>, ...plugins: Contributions[]) {
  await write(files);
  const loaded = plugins.map((parts, index) => ({
    setting: { use: `p${index}`, options: {}, line: 1 },
    plugin: { name: `p${index}`, api: 1, setup: () => parts },
  }));
  const { files: output, problems } = await generate(await loadProject(root, { plugins: loaded }), { isIncluded: isPublic });
  return { text: (path: string) => String(output.get(path)), has: (path: string) => output.has(path), all: output, problems: problems.map(({ file, line, message }) => `${file}${line === undefined ? "" : `:${line}`}: ${message}`) };
}

const price = defineBlock({
  name: "price-tag",
  options: { amount: { kind: "number", required: true }, featured: { kind: "boolean" }, tags: { kind: "list" }, href: { kind: "url" } },
  text: ({ tags }) => tags?.join(" "),
  render: ({ options, children, link, heading }) =>
    html`<div id="${heading("Price", 3)}" class="${options.featured && "featured"}">${options.amount * 2}|${options.tags}|<a href="${link(options.href ?? "/")}">x</a>${children}</div>`,
});

test("a custom block works in every format, with typed options, links and search", async () => {
  const { text, problems } = await build(
    {
      "docs/index.md": '<PriceTag amount="5" featured tags="a, <b>" href="./b.yaml">Some **text**</PriceTag>',
      "docs/b.yaml": 'contents:\n  - { type: price-tag, amount: 5, featured: true, tags: [a, "<b>"], href: ./b.yaml, text: "Some **text**" }',
    },
    { blocks: [price] },
  );
  expect(problems).toEqual([]);
  const block = (href: string) => `<div id="price" class="featured">10|a&lt;b&gt;|<a href="${href}">x</a><p>Some <strong>text</strong></p>\n</div>`;
  expect(text("index.html")).toContain(block("./b/"));
  expect(text("b/index.html")).toContain(block("../b/"));
  expect(text("index.html")).toContain('data-heading="price"');
  const entries = JSON.parse(text("_docweave/search.json"));
  expect(entries).toContainEqual({ route: "/", page: "Home", id: "price", heading: "Price", text: "Some text" });
  expect(entries).toContainEqual({ route: "/b", page: "B", heading: "", text: "a <b>" });
});

test("mistakes in custom blocks have a file and line", async () => {
  const { problems } = await build(
    { "docs/index.md": '\n<PriceTag amount="lots" color="red" />\n<PriceTag amount="1" href="./gone.md" />\n<Broken />\n<Slow />\n<Text />' },
    {
      blocks: [
        price,
        { name: "broken", render: () => { throw new Error("oops"); } },
        { name: "slow", render: async () => { throw new Error("later"); } },
        { name: "text", render: () => "<b>" as never },
      ],
    },
  );
  expect(problems.sort()).toEqual([
    "index.md: Link to /gone, which is not a page on this site",
    'index.md:2: "amount" on "price-tag" must be a number',
    'index.md:2: "price-tag" has no "color" option',
    'index.md:4: Block "broken" from plugin "p0" failed: oops',
    'index.md:5: Block "slow" from plugin "p0" failed: later',
    'index.md:6: Block "text" from plugin "p0" failed: render must return html`...`',
  ]);
});

test("blocks can draw asynchronously and nest", async () => {
  const wrap = { name: "wrap", render: async ({ children }: { children: ReturnType<typeof raw> }) => html`[${children}]` };
  // Reads its content only after waiting, so the block inside starts later than the one outside.
  const late = { name: "late", render: async (context: { children: ReturnType<typeof raw> }) => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    return html`(${context.children})`;
  } };
  const { text } = await build({ "docs/index.md": "<Wrap><Late><Wrap>a $& b</Wrap></Late></Wrap>" }, { blocks: [wrap, late] });
  expect(text("index.html")).toContain("[([<p>a $&amp; b</p>\n])]");
});

test("a built-in block can be wrapped, and keeps its options and heading order", async () => {
  const step = { name: "step", replaces: true, options: { time: { kind: "text" } }, render: ({ options, renderDefault }: any) => html`<i>${options.time}</i>${renderDefault()}` } as const;
  const { text, problems } = await build({ "docs/index.md": '<Steps><Step title="First" time="1m">\n\n### Inner\n\n</Step></Steps>' }, { blocks: [step] });
  expect(problems).toEqual([]);
  expect(text("index.html")).toContain('<i>1m</i><section class="dw-step"><h3 id="first">');
  expect(text("index.html").match(/data-heading="[^"]*"/g)).toEqual(['data-heading="first"', 'data-heading="inner"']);
});

test("name conflicts are errors", async () => {
  const block = (name: string, replaces = false) => ({ name, replaces, render: () => html`` });
  const { problems } = await build({ "docs/index.md": "" }, { blocks: [block("a"), block("callout"), block("nope", true), block("Bad")] }, { blocks: [block("a")] });
  expect(problems).toEqual([
    'docweave.yaml: Plugin "p0" defines "callout", which is a built-in block. Set "replaces: true" if that is intended',
    'docweave.yaml: Plugin "p0" replaces "nope", but there is no built-in block with that name',
    'docweave.yaml: Plugin "p0" has a block with an invalid name: Bad',
    'docweave.yaml: Plugins "p0" and "p1" both define the block "a"',
  ]);
});

test("regions can be filled, wrapped and replaced, in plugin order", async () => {
  const { text, problems } = await build(
    { "docs/index.md": "Hi", "docs/a.md": '<Example title="T">\n\n```js\nx\n```\n\n</Example>' },
    {
      regions: {
        footer: ({ content, site }) => html`${content}<p>1 ${site.name}</p>`,
        "sidebar-top": () => html`<b>mine</b>`,
        navigation: ({ site }) => html`${site.pages.length} pages`,
        "example-actions": ({ content, example }) => html`${content}<a href="#">Run ${example.files[0]!.language}</a>`,
        "not-found": () => html`Lost`,
      },
    },
    { regions: { footer: ({ content, page }) => html`${content}<p>2 ${page.title}</p>` } },
  );
  expect(problems).toEqual([]);
  expect(text("a/index.html")).toMatch(/<footer><p>1 docweave-\w+<\/p><p>2 A<\/p><\/footer>/);
  expect(text("a/index.html")).toContain('<a href="#">Run js</a>');
  expect(text("a/index.html")).not.toContain("data-search-open");
  expect(text("a/index.html")).toContain('aria-label="Pages">2 pages</nav>');
  expect(text("404.html")).toContain('tabindex="-1">Lost');
});

test("hooks take part in the build, in order", async () => {
  const { text, problems } = await build(
    { "docs/index.md": "Home words" },
    {
      hooks: {
        pages: ({ site }) => [
          { file: "news/layout.yaml", source: "title: News" },
          { file: "news/one.md", source: `Made for ${site.name} [home](../index.md)` },
        ],
        search: ({ entries }) => entries.map((entry) => ({ ...entry, text: `${entry.text}!` })),
        files: ({ pages }) => [{ path: "list.txt", contents: pages.map(({ route }) => route).join() }],
      },
    },
    { hooks: { search: ({ entries }) => entries.slice(0, 1).map((entry) => ({ ...entry, text: `${entry.text}?` })) } },
  );
  expect(problems).toEqual([]);
  expect(text("news/one/index.html")).toContain('<a href="../../">home</a>');
  expect(text("news/one/index.html")).toContain("News");
  expect(text("list.txt")).toBe("/,/news/one");
  expect(JSON.parse(text("_docweave/search.json"))).toEqual([{ route: "/", page: "Home", heading: "", text: "Home words!?" }]);
});

test("plugins never see excluded pages and can't get around the rules", async () => {
  const seen: unknown[] = [];
  const { text, has, problems } = await build(
    {
      "docs/index.md": "",
      "docs/quiet.md": "---\nvisibility: unlisted\n---\n",
      "docs/secret/layout.yaml": "title: SECRET\ndefaults: { visibility: private }",
      "docs/secret/a.md": "SECRET",
    },
    {
      regions: { footer: ({ site, content }) => { seen.push(site); return content; } },
      hooks: {
        pages: () => [
          { file: "secret/b.md", source: "---\nvisibility: public\n---\nSECRET too" },
          { file: "index.md", source: "Mine" },
          { file: "../up.md", source: "" },
          { file: "a.txt", source: "" },
        ],
        validate: (input) => {
          seen.push(input);
          (input.pages as unknown[]).length = 0;
          return [{ file: "index.md", line: 3, message: "Needs work" }];
        },
        search: ({ entries }) => [...entries, { route: "/secret/a", page: "", heading: "", text: "" }],
        files: (input) => {
          seen.push(input);
          return ["index.html", "INDEX.html", "_docweave/x.js", "../x", "C:/x", "a\\b"].map((path) => ({ path, contents: "Mine" }));
        },
      },
    },
  );
  expect(JSON.stringify(seen)).not.toContain("SECRET");
  expect(JSON.stringify(seen.at(-1))).not.toContain("/quiet");
  expect(has("secret/b/index.html")).toBe(false);
  expect(text("index.html")).not.toContain("Mine");
  expect(problems.map((problem) => problem.replace('docweave.yaml: Plugin "p0", ', ""))).toEqual([
    'pages: "index.md" already exists',
    'pages: "../up.md" is not the path of a page or layout.yaml',
    'pages: "a.txt" is not the path of a page or layout.yaml',
    "index.md:3: Needs work",
    'search: "/secret/a" is not a page in search',
    'files: "index.html" belongs to Docweave or already exists',
    'files: "INDEX.html" belongs to Docweave or already exists',
    'files: "_docweave/x.js" belongs to Docweave or already exists',
    'files: "../x" is not a path inside the site',
    'files: "C:/x" is not a path inside the site',
    'files: "a\\b" is not a path inside the site',
  ]);
});

test("theme settings are applied over a theme plugin, and only one theme is allowed", async () => {
  const theme = { theme: { settings: { colors: { accent: "red", text: "blue" } } } };
  const { text, problems } = await build({ "docs/index.md": "", "docweave.yaml": "theme: { colors: { accent: green } }" }, theme);
  expect(problems).toEqual([]);
  expect(text("_docweave/docweave.css")).toContain("--dw-color-accent: green;\n  --dw-color-text: blue;");
  expect((await build({}, theme, theme)).problems).toEqual(['docweave.yaml: Plugins "p0" and "p1" are both themes. Use one']);
});

test("mistakes in a plugin's shape are explained", async () => {
  await write({ "docs/index.md": "" });
  const load = async (plugin: unknown, options = {}) => (await loadProject(root, { plugins: [{ setting: { use: "x", options, line: 4 }, plugin }] })).problems.map(({ message }) => message);
  expect(await load({})).toEqual(['"x" is not a plugin. Its default export needs a "name", an "api" version and a "setup" function']);
  expect(await load({ name: "x", api: 2, setup() {} })).toEqual(['Plugin "x" is made for plugin version 2, and this Docweave supports 1. Update Docweave']);
  expect(await load({ name: "x", api: 1, setup: () => ({ hooks: { beforeRender() {} } }) })).toEqual([
    'Plugin "x": there is no hook called "beforeRender". Known: pages, validate, search, files, done',
  ]);
  expect(await load({ name: "x", api: 1, options: { id: { kind: "text", required: true } }, setup: () => ({}) }, { idd: "a" })).toEqual([
    '"x" has no "idd" option',
    '"x" needs "id"',
  ]);
});

// These run the real command, because loading goes through Node's own module system.
const command = fileURLToPath(new URL("../bin/docweave.js", import.meta.url));
const docweave = (...args: string[]) =>
  promisify(execFile)(process.execPath, [command, ...args, root]).then(
    ({ stdout }) => ({ code: 0, output: stdout }),
    (error: { code: number; stdout: string; stderr: string }) => ({ code: error.code, output: error.stdout + error.stderr }),
  );
const source = (name: string) => `import { definePlugin, html } from "docweave/plugin";
export default definePlugin({ name: "${name}", api: 1, options: { word: { kind: "text" } }, setup: ({ options }) => ({
  blocks: [{ name: "${name}-hello", render: () => html\`<b>\${options.word} & ${name}</b>\`, styles: new URL("./a.css", import.meta.url), client: new URL("./a.js", import.meta.url) }],
  hooks: { async done({ folder, files }) { const { writeFile } = await import("node:fs/promises"); await writeFile(folder + "/${name}.txt", String(files.includes("index.html"))); } },
}) });`;

test("local files and npm packages load the same way, without installing Docweave", async () => {
  const packageJson = { name: "docweave-pack", type: "module", exports: { import: "./index.js" } };
  await write({
    "docs/index.md": "<LocalHello />\n<DocweavePackHello />",
    "docs/plain.md": "",
    "docweave.yaml": "plugins:\n  - { use: ./ext/local.js, options: { word: Hi } }\n  - { use: docweave-pack, options: { word: Yo } }",
    "ext/local.js": source("local"),
    "ext/a.css": "b { color: red }",
    "ext/a.js": "export default () => {}",
    "node_modules/docweave-pack/package.json": JSON.stringify(packageJson),
    "node_modules/docweave-pack/index.js": source("docweave-pack"),
    "node_modules/docweave-pack/a.css": "b { color: blue }",
    "node_modules/docweave-pack/a.js": "export default () => {}",
  });
  expect(await docweave("build")).toMatchObject({ code: 0 });
  const read = (file: string) => readFile(join(root, "dist", file), "utf8");
  const page = await read("index.html");
  expect(page).toContain('data-dw-client="./_docweave/plugins/local/a.js" data-dw-options="{}"><b>Hi &amp; local</b>'.replace("&amp; local", "& local"));
  expect(page).toContain("<b>Yo & docweave-pack</b>");
  expect(page).toContain('href="./_docweave/plugins/docweave-pack/a.css"');
  expect(await read("plain/index.html")).not.toContain("_docweave/plugins");
  expect(await read("_docweave/plugins/local/a.css")).toBe("@layer docweave-plugins {\nb { color: red }\n}\n");
  expect(await read("local.txt")).toBe("true");
}, 20000);

test("plugins that can't be loaded are explained, with the line", async () => {
  await write({ "docs/index.md": "", "docweave.yaml": "plugins:\n  - ./gone.js\n  - docweave-nope\n  - ./bad.js\n  - ./empty.mjs", "bad.js": "import 'also-gone'", "empty.mjs": "" });
  const { code, output } = await docweave("check");
  expect(code).toBe(1);
  expect(output).toContain("docweave.yaml:2: There is no plugin at ./gone.js");
  expect(output).toContain(`docweave.yaml:3: Plugin "docweave-nope" isn't installed. Run: npm install --save-dev docweave-nope`);
  expect(output).toContain(`docweave.yaml:4: Plugin "./bad.js" couldn't be loaded: Cannot find package 'also-gone'`);
  expect(output).toContain('docweave.yaml:5: Plugin "./empty.mjs" has no default export');
}, 20000);

const client = (name: string, file: string) => ({ name, render: () => html`<i></i>`, client: { href: pathToFileURL(join(root, file)).href } });

test("browser code can be TypeScript, use packages and share code", async () => {
  await write({
    "node_modules/tiny/package.json": JSON.stringify({ name: "tiny", type: "module", exports: "./index.js" }),
    "node_modules/tiny/index.js": "export const shared = 'from tiny ' + process.env.NODE_ENV;",
    "ext/one.ts": "import { shared } from 'tiny'; import type { X } from './types'; export default (el: HTMLElement, _: X) => { el.title = shared; };",
    "ext/two.tsx": "import { shared } from 'tiny'; export default (el) => import('./later').then((m) => m.run(el, shared));",
    "ext/later.ts": "export const run = (el: Element, text: string) => el.append(text);",
    "ext/types.ts": "export interface X {}",
  });
  const { text, all, problems } = await build({ "docs/index.md": "<One />\n<Two />", "docs/a.md": "" }, { blocks: [client("one", "ext/one.ts"), client("two", "ext/two.tsx")] });
  expect(problems).toEqual([]);
  expect(text("index.html")).toContain('data-dw-client="./_docweave/plugins/p0/one.js"');
  expect(text("a/index.html")).not.toContain("plugins/");
  expect(text("_docweave/plugins/p0/one.js")).not.toMatch(/HTMLElement|process\.env/);
  const shared = [...all.keys()].filter((path) => path.includes("plugins/shared/"));
  expect(shared.filter((path) => text(path).includes("from tiny production"))).toHaveLength(1);
  expect(shared.some((path) => path.includes("/later-"))).toBe(true);
});

test("browser code that can't work is an error", async () => {
  await write({ "ext/a.js": "import 'not-installed'; export default () => {}", "ext/b.js": "import { readFile } from 'node:fs'; export default () => readFile;", "ext/c.js": "export default (" });
  const problemsOf = async (file: string) => (await build({ "docs/index.md": "<Broken />" }, { blocks: [client("broken", file)] })).problems.join();
  expect(await problemsOf("ext/a.js")).toContain('imports "not-installed", which isn\'t installed or can\'t run in a browser');
  expect(await problemsOf("ext/b.js")).toContain('imports "node:fs"');
  expect(await problemsOf("ext/c.js")).toContain("c.js");
  expect(await problemsOf("ext/gone.js")).toContain("there is no file at");
});

test("llms.txt lists public pages by section, and an author can replace it", async () => {
  const files = {
    "docweave.yaml": "name: Lib\ndescription: Does things.\nurl: https://x.example/lib",
    "docs/index.md": "Hi",
    "docs/guides/layout.yaml": "order: [b, a]",
    "docs/guides/a.md": "---\ntitle: A [x]\ndescription: |\n  Two\n  lines\n---",
    "docs/guides/b.yaml": "contents: []",
    "docs/guides/deep/c (1).md": "",
    "docs/quiet.md": "---\nvisibility: unlisted\n---",
    "docs/secret/x.md": "---\nvisibility: private\n---",
  };
  const { text, problems } = await build(files);
  expect(problems).toEqual([]);
  expect(text("llms.txt")).toBe(
    "# Lib\n\n> Does things.\n\nBase URL: https://x.example/lib/\n\n## Home\n\n- [Home](index.md)\n\n## Guides\n\n- [B](guides/b/)\n- [A \\[x\\]](guides/a.md): Two lines\n- [C (1)](guides/deep/c%20%281%29.md)\n",
  );
  expect(text("guides/a/index.html")).toContain('<link rel="alternate" type="text/markdown" href="../../guides/a.md">');
  expect(text("guides/a/index.html")).toContain('<link rel="describedby" type="text/markdown" href="../../llms.txt">');
  expect(text("guides/b/index.html")).not.toContain('rel="alternate"');
  expect((await build({ "docs/_public/llms.txt": "Mine" })).all.get("llms.txt")).toMatchObject({ copyFrom: expect.stringContaining("llms.txt") });
});

test("the plugins command lists what each plugin adds", async () => {
  await write({ "docs/index.md": "", "docweave.yaml": "plugins: [./ext/local.js]", "ext/local.js": source("local") });
  const { code, output } = await docweave("plugins");
  expect(code).toBe(0);
  expect(output).toBe("local  ./ext/local.js\n  blocks   local-hello\n  hooks    done\n");
}, 20000);

test("dev loads a plugin again when a file it imports changes", async () => {
  const entry = 'import { definePlugin, html } from "docweave/plugin"; import { word } from "./lib/word.js"; export default definePlugin({ name: "a", api: 1, setup: () => ({ blocks: [{ name: "hi", render: () => html`<b>${word}</b>` }] }) });';
  await write({ "docs/index.md": "<Hi />", "docweave.yaml": "plugins: [./ext/a.mjs]", "ext/a.mjs": entry, "ext/lib/word.js": "export const word = 'one';", "ext/package.json": '{"type":"module"}' });
  const server = spawn(process.execPath, [command, "dev", root, "--port", "0"]);
  try {
    const address = await new Promise<string>((resolve) => server.stdout.on("data", (data) => resolve(/http:\S+/.exec(String(data))![0])));
    const word = async () => /<b>(\w+)<\/b>/.exec(await (await fetch(address)).text())?.[1];
    expect(await word()).toBe("one");
    await write({ "ext/lib/word.js": "export const word = 'two';" });
    await vi.waitFor(async () => expect(await word()).toBe("two"), { timeout: 8000, interval: 50 });
  } finally {
    server.kill();
    await new Promise((resolve) => server.once("exit", resolve));
  }
}, 20000);

test("a React component is drawn by the build and bundled for the browser", async () => {
  const fixture = fileURLToPath(new URL("./fixtures/react", import.meta.url));
  await promisify(execFile)(process.execPath, [command, "build", fixture, "--out", join(root, "out")]);
  const read = (file: string) => readFile(join(root, "out", file), "utf8");
  expect(await read("index.html")).toMatch(/data-dw-options="{&quot;start&quot;:3}"><button type="button">Count: <!-- -->3<\/button>/);
  expect(await read("_docweave/plugins/react-counter/counter.client.js")).not.toContain("process.env");
}, 20000);
