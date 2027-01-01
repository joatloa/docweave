import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createDevServer } from "../src/commands/dev.js";
import { run } from "../src/index.js";

let root: string;
let output: string[];

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "docweave-"));
  output = [];
  for (const method of ["log", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation((line: string) => void output.push(line));
  }
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

async function build(files: Record<string, string>, ...options: string[]): Promise<number> {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), text);
  }
  return run(["build", root, ...options]);
}
const read = (file: string) => readFile(join(root, file), "utf8");
async function allText(folder: string): Promise<string> {
  const entries = await readdir(join(root, folder), { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile() && !entry.name.endsWith(".woff2"));
  return (await Promise.all(files.map(async (file) => file.parentPath + file.name + (await readFile(join(file.parentPath, file.name), "utf8"))))).join("\n");
}

const PROJECT = {
  "docweave.yaml": "name: Acme\nurl: https://acme.example\nrepository: https://github.com/acme/all\nlibraries:\n  - packages/core\n  - { folder: packages/acme-net, address: net }",
  "docs/index.md": "[Core](../packages/core/docs/install.md#set-up)",
  "docs/choosing.md": "How to choose",
  "packages/core/docweave.yaml": "name: Acme Core\ndescription: The heart.\nlinks: [{ label: Setup, href: install.md }]",
  "packages/core/docs/index.md": "Core home",
  "packages/core/docs/install.md": "## Set up\n\n[Retries](../../acme-net/docs/guides/retries.md) [Choose](../../../docs/choosing.md) [Home](/) ![x](_x.svg)",
  "packages/core/docs/_x.svg": "<svg/>",
  "packages/core/docs/_public/core.txt": "core",
  "packages/acme-net/docs/guides/retries.md": "---\ntitle: Retries\n---\nTry again",
};

test("libraries share a site, and each keeps its own navigation", async () => {
  expect(await build(PROJECT), output.join("\n")).toBe(0);

  // ----- Links between docs folders
  expect(await read("dist/index.html")).toContain('href="./core/install/#set-up"');
  const install = await read("dist/core/install/index.html");
  expect(install).toContain('<a href="../../net/guides/retries/">Retries</a>');
  expect(install).toContain('<a href="../../choosing/">Choose</a>');
  expect(install).toContain('<a href="../../core/">Home</a>');
  expect(install).toContain('src="../../core/_x.svg"');
  expect(await read("dist/core/_x.svg")).toBe("<svg/>");
  expect(await read("dist/core/core.txt")).toBe("core");
  expect(await read("dist/core/install.md")).toContain("## Set up");

  // ----- Around the page
  expect(install).toContain("<title>Install · Acme Core</title>");
  expect(install).toContain('<html lang="en" data-library="core">');
  expect(install).toContain('<link rel="canonical" href="https://acme.example/core/install/">');
  const sidebar = /<aside class="dw-sidebar"[\s\S]*?<\/aside>/.exec(install)![0];
  expect(sidebar).toContain("Install");
  expect(sidebar).not.toMatch(/Choosing|Retries/);
  const menu = /<details class="dw-libraries">[\s\S]*?<\/details>/.exec(install)![0];
  expect([...menu.matchAll(/<span>([^<]*)</g)].map(([, name]) => name)).toEqual(["Acme", "Acme Core", "acme-net"]);
  expect(menu).toContain('<a href="../../core/" aria-current="true">');
  expect(install).toMatch(/<div class="dw-links"><a href="\.\.\/\.\.\/core\/install\/">Setup/);

  // ----- What scripts and tools see
  const manifest = JSON.parse(await read("dist/_docweave/manifest.json"));
  expect(manifest.libraries.map(({ name, address }: { name: string; address: string }) => [name, address])).toEqual([["Acme Core", "core"], ["acme-net", "net"]]);
  expect(manifest.pages).toContainEqual({ route: "/net/guides/retries", title: "Retries", library: "net" });
  const search = JSON.parse(await read("dist/_docweave/search.json"));
  expect(search).toContainEqual({ route: "/net/guides/retries", page: "Retries", library: "net", heading: "", text: "Try again" });
  expect(await read("dist/llms.txt")).toContain("## acme-net\n\n- [Retries](net/guides/retries.md)");
  expect(await read("dist/sitemap.xml")).toContain("https://acme.example/net/guides/retries/");
});

test("without docs of its own, a project's homepage lists its libraries", async () => {
  const files = Object.fromEntries(Object.entries(PROJECT).filter(([file]) => !file.startsWith("docs/")));
  files["packages/core/docs/install.md"] = "x";
  expect(await build(files), output.join("\n")).toBe(0);
  const home = await read("dist/index.html");
  expect(home).toContain('<a href="./core/">Acme Core</a>');
  expect(home).toContain("The heart.");
  expect(home).toContain('<a href="./net/">acme-net</a>');
});

test("a library for another audience leaves no trace", async () => {
  const files = {
    "docweave.yaml": "name: Acme\nlibraries: [open, tools/HUSH]",
    "docs/index.md": "Hi",
    "open/docs/index.md": "Open",
    "tools/HUSH/docweave.yaml": "description: HUSH text",
    "tools/HUSH/docs/layout.yaml": "defaults: { visibility: internal }",
    "tools/HUSH/docs/index.md": "HUSH page",
    "tools/HUSH/docs/_public/hush.txt": "HUSH file",
  };
  expect(await build(files), output.join("\n")).toBe(0);
  expect((await allText("dist")).replaceAll(root, "")).not.toMatch(/hush/i);
  expect(await run(["build", root, "--internal"])).toBe(0);
  expect(await allText("dist-internal")).toContain("HUSH page");

  expect(await build({ "docs/index.md": "[x](../tools/HUSH/docs/index.md)" })).toBe(1);
  expect(output.join("\n")).toContain("Link to /HUSH, which is not a page on this site");
});

test("mistakes name the library's file, and conflicts are reported", async () => {
  const files = {
    "docweave.yaml": "libraries: [core, gone, docs/inner]",
    "docs/index.md": "Hi",
    "docs/core/a.md": "Mine",
    "core/docs/index.md": "<Nope />\n\n[a](./missing.md)",
    "core/docs/b.md": "---\nvisibility: x\n---",
    "docs/inner/docs/a.md": "",
  };
  expect(await build(files)).toBe(1);
  const text = output.join("\n");
  expect(text).toContain('core/docs/index.md:1: Unknown component "nope"');
  expect(text).toContain("core/docs/b.md:2:");
  expect(text).toContain("core/docs/index.md: Link to /core/missing, which is not a page on this site");
  expect(text).toContain('core/a.md: "core/a.md" has the address /core/a, which belongs to the library in "core/docs"');
  expect(text).toContain("gone/docs: There is no docs folder here");
  expect(text).toContain('docweave.yaml:1: The docs folders "docs" and "docs/inner/docs" overlap');
});

test("the output can't replace a library's docs", async () => {
  expect(await build(PROJECT, "--out", join(root, "packages/core"))).toBe(1);
  expect(output.join("\n")).toContain("holds source files");
  expect(await read("packages/core/docs/index.md")).toBe("Core home");
});

test("pages lead to the files they were written in", async () => {
  const files = {
    "docweave.yaml": "edit: https://code.example/edit/main/\nlibraries: [core, other]",
    "docs/a b.md": "",
    "docs/deep/c.md": "",
    "core/docs/x.md": "",
    "other/docweave.yaml": "edit: https://other.example/edit/trunk",
    "other/docs/y.md": "",
  };
  expect(await build(files), output.join("\n")).toBe(0);
  const edit = async (page: string) => /class="dw-edit"><a href="([^"]*)/.exec(await read(`dist/${page}/index.html`))?.[1];
  expect(await edit("a b")).toBe("https://code.example/edit/main/docs/a%20b.md");
  expect(await edit("core/x")).toBe("https://code.example/edit/main/core/docs/x.md");
  expect(await edit("other/y")).toBe("https://other.example/edit/trunk/docs/y.md");
  // Nobody wrote the list of pages in a folder.
  expect(await edit("deep")).toBeUndefined();
});

test("dev notices changes in the docs and settings of every library", async () => {
  await build(PROJECT);
  const { server, close } = await createDevServer(root);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const get = async (path: string) => (await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`)).text();
  try {
    expect(await get("/net/guides/retries/")).toContain("Try again");
    await writeFile(join(root, "packages/acme-net/docs/guides/retries.md"), "Try once more");
    await vi.waitFor(async () => expect(await get("/net/guides/retries/")).toContain("Try once more"), { timeout: 8000, interval: 50 });
    await writeFile(join(root, "packages/core/docweave.yaml"), "name: Renamed");
    await vi.waitFor(async () => expect(await get("/core/")).toContain("<title>Renamed</title>"), { timeout: 8000, interval: 50 });
  } finally {
    close();
  }
}, 20000);
