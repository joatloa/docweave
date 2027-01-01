import { readFile, readdir } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const packages = fileURLToPath(new URL("../packages", import.meta.url));

async function importsOf(name: string): Promise<string[]> {
  const source = join(packages, name, "src");
  const files = (await readdir(source, { recursive: true })).filter((file) => file.endsWith(".ts"));
  const contents = await Promise.all(files.map((file) => readFile(join(source, file), "utf8")));
  return contents.flatMap((text) => [...text.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((match) => match[1]!));
}

// A site must work without API extraction. See "Packages" in docs/internal/architecture.md.
test.each(["core", "renderer", "browser", "cli", "api"])("%s does not depend on API extraction", async (name) => {
  const imports = await importsOf(name);
  expect(imports.length).toBeGreaterThan(0);
  expect(imports.filter((path) => /^docweave-|adapter-/.test(path))).toEqual([]);
  // The exception is checked below.
  if (name !== "cli") expect(imports).not.toContain("@docweave/api");
});

test("only one file loads the API package, and only when it is needed", async () => {
  const source = join(packages, "cli/src");
  const uses = [];
  for (const file of (await readdir(source, { recursive: true })).filter((path) => path.endsWith(".ts"))) {
    const text = await readFile(join(source, file), "utf8");
    if (text.includes('"@docweave/api"')) uses.push(file.replaceAll("\\", "/"));
    expect(text, file).not.toMatch(/^import (?!type).*"@docweave\/api"/m);
  }
  expect(uses).toEqual(["reference.ts"]);
});

// Everything that is special about a language is in its adapter.
test("no language is named outside its adapter", async () => {
  const named = [];
  for (const name of ["core", "renderer", "browser", "api"]) {
    const source = join(packages, name, "src");
    for (const file of await readdir(source, { recursive: true })) {
      if (file.endsWith(".ts") && /rustdoc|cargo|tsconfig|package\.json|(name|language) === "(rust|typescript)"/i.test(await readFile(join(source, file), "utf8"))) named.push(`${name}/${file}`);
    }
  }
  expect(named).toEqual([]);
});

test.each(["plugin", "core", "renderer", "browser", "api"])("%s has no file access", async (name) => {
  expect((await importsOf(name)).filter((path) => path.startsWith("node:"))).toEqual([]);
});

// Folders and shared files inside a package, lowest first. Each may import only
// itself and those before it. See "Inside a package" in docs/internal/architecture.md.
test.each([
  ["core", ["model", "routes", "config", "content", "site"]],
  ["renderer", ["theme", "drawing", "content", "document"]],
  ["cli", ["own-files", "plugins", "reference", "project", "output", "commands"]],
])("folders in %s depend on each other in one direction", async (name, layers) => {
  const source = join(packages, name, "src");
  const layerOf = (file: string) => relative(source, file).split(/[\\/]/)[0]!.replace(/\.[jt]s$/, "");
  const upward = [];
  let count = 0;
  for (const file of (await readdir(source, { recursive: true })).filter((path) => path.endsWith(".ts"))) {
    const from = layerOf(join(source, file));
    if (!layers.includes(from)) continue;
    const text = await readFile(join(source, file), "utf8");
    for (const [, path] of text.matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) {
      const to = layerOf(join(source, dirname(file), path!));
      count++;
      if (!layers.includes(to) || layers.indexOf(to) > layers.indexOf(from)) upward.push(`${file} imports ${path}`);
    }
  }
  expect(count).toBeGreaterThan(5);
  expect(upward).toEqual([]);
});

// `html` escapes every value and `raw` escapes none. Each of these files says
// why its use is safe. See packages/renderer/src/drawing/html.ts.
test("only a few files use HTML without escaping it", async () => {
  const uses = [];
  for (const name of ["core", "renderer", "cli", "api"]) {
    const source = join(packages, name, "src");
    for (const file of await readdir(source, { recursive: true })) {
      if (file.endsWith(".ts") && /\braw\(/.test(await readFile(join(source, file), "utf8"))) uses.push(`${name}/${file.replaceAll("\\", "/")}`);
    }
  }
  expect(uses.sort()).toEqual([
    "cli/commands/dev.ts",
    "renderer/content/blocks.ts",
    "renderer/content/markdown.ts",
    "renderer/document/document.ts",
    "renderer/drawing/html.ts",
    "renderer/drawing/icons.ts",
  ]);
});

// The bundler can be exchanged by changing one file. Plugins only name a source
// file and get a function called, and neither mentions what is in between.
test("only one file knows which bundler is used", async () => {
  const mentions = [];
  for (const name of ["plugin", "core", "renderer", "browser", "cli"]) {
    const source = join(packages, name, "src");
    for (const file of await readdir(source, { recursive: true })) {
      if (file.endsWith(".ts") && /rolldown/i.test(await readFile(join(source, file), "utf8"))) mentions.push(`${name}/${file.replaceAll("\\", "/")}`);
    }
  }
  expect(mentions).toEqual(["cli/output/bundle.ts"]);
});

test("Docweave's own plugins use only the public contract", async () => {
  const extensions = fileURLToPath(new URL("../extensions", import.meta.url));
  const files = (await readdir(extensions, { recursive: true })).filter((file) => /\.[jt]s$/.test(file) && !file.includes("node_modules"));
  expect(files.length).toBeGreaterThan(3);
  for (const file of files) {
    const text = await readFile(join(extensions, file), "utf8");
    const imports = [...text.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((match) => match[1]!);
    expect(imports.filter((path) => /docweave|^\.\.\//.test(path) && path !== "docweave/plugin"), file).toEqual([]);
  }
});

test("the plugin contract imports nothing outside itself", async () => {
  expect((await importsOf("plugin")).filter((path) => !path.startsWith("./"))).toEqual([]);
});
