// Builds the npm package in `.package`. The internal packages become part of
// it, because only one name is published. Libraries stay normal dependencies.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { rolldown } from "../packages/browser/node_modules/rolldown/dist/index.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, ".package");
const readJson = async (path) => JSON.parse(await readFile(join(root, path), "utf8"));

// ----- Setup output directory
await rm(out, { recursive: true, force: true });
await mkdir(out);

// ----- Collect package dependencies
const manifests = await Promise.all(["cli", "api", "core", "renderer", "plugin"].map((name) => readJson(`packages/${name}/package.json`)));
const dependencies = {};
for (const manifest of manifests) {
  for (const [name, range] of Object.entries(manifest.dependencies ?? {})) {
    if (name.startsWith("@docweave/")) continue;
    if (dependencies[name] !== undefined && dependencies[name] !== range) throw new Error(`Two ranges for ${name}`);
    dependencies[name] = range;
  }
}

// ----- Bundle CLI and plugin entry points
const OWN_FILES = `export const ownFiles = {
  browserScript: new URL("./docweave-site.js", import.meta.url).href,
  pluginContract: new URL("./plugin.js", import.meta.url).href,
  resolveHooks: new URL("../bin/resolve-hooks.js", import.meta.url).href,
};`;
const isLibrary = (id) => Object.keys(dependencies).some((name) => id === name || id.startsWith(`${name}/`));
const build = await rolldown({
  input: { index: join(root, "packages/cli/dist/index.js"), plugin: join(root, "packages/cli/dist/plugin.js") },
  platform: "node",
  external: isLibrary,
  plugins: [{ name: "own-files", load: (id) => (/[\\/]cli[\\/]dist[\\/]own-files\.js$/.test(id) ? OWN_FILES : undefined) }],
});
const { output } = await build.write({ dir: join(out, "dist"), format: "es", chunkFileNames: "[name]-[hash].js" });
await build.close();

// ----- Validate bundled imports
// Anything that is neither a library, a part of Node nor in the package would fail after installing.
const written = new Set(output.map(({ fileName }) => fileName));
for (const { imports = [], dynamicImports = [] } of output) {
  for (const id of [...imports, ...dynamicImports]) {
    if (!written.has(id) && !id.startsWith("node:") && !isLibrary(id)) throw new Error(`The package would import "${id}", which isn't in it`);
  }
}

// ----- Copy package assets
await cp(join(root, "packages/cli/bin"), join(out, "bin"), { recursive: true });
await cp(join(root, "packages/browser/dist/docweave.js"), join(out, "dist/docweave-site.js"));
await cp(join(root, "packages/plugin/dist"), join(out, "dist/types"), { recursive: true, filter: (path) => !/\.(js|map|tsbuildinfo)$/.test(path) });
await cp(join(root, "LICENSE"), join(out, "LICENSE"));

// ----- Generate package manifest
const [{ name, version, description, license, type }] = manifests;
// Without "./", because npm removes such a command when it publishes.
const bin = { docweave: "bin/docweave.js" };
const { engines } = await readJson("package.json");
const repository = { type: "git", url: "git+https://github.com/joatloa/docweave.git" };
const homepage = "https://joatloa.github.io/docweave/";
const bugs = "https://github.com/joatloa/docweave/issues";
// npm wants a tag for alphas. `npx docweave` follows "latest", and there is no stable version yet to keep it for.
const publishConfig = { access: "public", tag: "latest" };
const exports = { "./plugin": { types: "./dist/types/index.d.ts", default: "./dist/plugin.js" } };
const manifest = { name, version, description, license, type, homepage, repository, bugs, keywords: ["documentation", "docs", "static-site", "static-site-generator", "markdown", "api-reference", "typescript", "rust", "cli"], engines, bin, exports, dependencies, publishConfig };
await writeFile(join(out, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);

// ----- Include third-party licenses
// MiniSearch is the only library whose code is inside the package.
const searchLicense = await readFile(join(root, "packages/browser/node_modules/minisearch/LICENSE.txt"), "utf8");
await writeFile(join(out, "THIRD-PARTY-LICENSES.txt"), `dist/docweave-site.js contains MiniSearch:\n\n${searchLicense}`);

// ----- Prepare npm README
// Links in the README are relative to the repository, which npm's website can't follow.
const readme = await readFile(join(root, "README.md"), "utf8");
await writeFile(join(out, "README.md"), readme.replace(/\]\((?!https?:)([^)]+)\)/g, "](https://github.com/joatloa/docweave/blob/main/$1)"));

// ----- Pack the languages
// Each is a plugin with a package of its own, so a site installs only those it uses.
for (const language of ["typescript", "rust"]) {
  const source = `packages/adapter-${language}`;
  const target = join(root, `.package-${language}`);
  await rm(target, { recursive: true, force: true });
  await cp(join(root, source, "dist"), join(target, "dist"), { recursive: true, filter: (path) => !/\.(d\.ts|map|tsbuildinfo)$/.test(path) });
  await cp(join(root, "LICENSE"), join(target, "LICENSE"));
  await cp(join(root, source, "README.md"), join(target, "README.md"));
  const { private: _, devDependencies: __, ...adapter } = await readJson(`${source}/package.json`);
  const published = { ...adapter, homepage: `${homepage}writing/api-reference/`, repository: { ...repository, directory: source }, bugs, keywords: ["docweave", "docweave-plugin", language, "api-reference", "documentation"], engines, publishConfig };
  await writeFile(join(target, "package.json"), `${JSON.stringify(published, null, 2)}\n`);
}

// ----- Report package result
console.log(`Packed docweave ${version} in .package, and its languages beside it`);
