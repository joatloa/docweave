// Installs the real npm package in an empty project, as a stranger would, builds
// a site and checks it on a plain web server. Nothing is published.
// `--size` also reports how much disk space Docweave takes, which needs its own install.

import { execFileSync } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// ----- Setup
const root = fileURLToPath(new URL("..", import.meta.url));
const work = await mkdtemp(join(tmpdir(), "docweave-smoke-"));
const project = join(work, "project");
const isWindows = process.platform === "win32";

// ----- Helpers
function command(name, args, cwd) {
  // On Windows npm is a script, which needs a shell.
  // None of the arguments has a space or comes from outside.
  return execFileSync(
    isWindows ? `${name}.cmd` : name,
    args,
    {
      cwd,
      encoding: "utf8",
      shell: isWindows,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
}

async function write(files) {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(project, file)), { recursive: true });
    await writeFile(join(project, file), text);
  }
}

function pack(folder) {
  const [{ filename, size, unpackedSize, files }] = Object.values(
    JSON.parse(
      command("npm", ["pack", "--json", "--pack-destination", work], folder),
    ),
  );

  return {
    file: `../${filename}`,
    size,
    unpackedSize,
    count: files.length,
  };
}

async function sizeOf(folder) {
  const entries = await readdir(folder, {
    recursive: true,
    withFileTypes: true,
  });

  const sizes = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => (
        await stat(join(entry.parentPath, entry.name))
      ).size),
  );

  return sizes.reduce((total, size) => total + size, 0);
}

const inMb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;

// ----- Pack, install and build
execFileSync(
  process.execPath,
  [join(root, "scripts/pack.mjs")],
  { cwd: root, stdio: "inherit" },
);

try {
  const docweave = pack(join(root, ".package"));
  const diagram = pack(join(root, "extensions/diagram"));
  const languages = ["typescript", "rust"].map((name) => pack(join(root, `.package-${name}`)).file);

  console.log(
    `Package: ${docweave.count} files, ${inMb(docweave.size)} to download, ${inMb(docweave.unpackedSize)} unpacked`,
  );

  await write({
    "package.json": JSON.stringify({ name: "someones-library", private: true }),
    "docweave.yaml": "name: Someone's library\nplugins: [./extensions/hello.js, docweave-diagram, docweave-typescript, docweave-rust]\nlibraries: [js, rs]\n",
    "docs/index.md": "Start [here](./guides/start.md#set-up).\n\n<Hello name=\"npm\" />\n",
    "docs/guides/start.md": "## Set up\n\n![Logo](../_logo.svg)\n\n```rust\nfn main() {}\n```\n\n<Diagram title=\"Flow\">\n\n```mermaid\nflowchart LR\n  a --> b\n```\n\n</Diagram>\n",
    "docs/_logo.svg": '<svg xmlns="http://www.w3.org/2000/svg"/>',
    // A library for each language. The one in Rust is read with the real tool.
    "js/docweave.yaml": "reference: { packages: [{ language: typescript }] }\n",
    "js/package.json": JSON.stringify({ name: "greeter", version: "1.0.0", types: "index.d.ts" }),
    "js/index.d.ts": "/** Says hello. */\nexport declare function greet(name: Name): Promise<string>;\nexport type Name = string;\n",
    "js/docs/index.md": "Call [greet](symbol:greet). In Rust: [Greeter](symbol:Greeter), or read [more](../../rs/docs/index.md).\n",
    "rs/docweave.yaml": `reference: { packages: [{ language: rust, options: { toolchain: ${process.env.DOCWEAVE_RUST_TOOLCHAIN ?? "nightly"} } }] }\n`,
    "rs/Cargo.toml": "[package]\nname = \"greeter-rs\"\nversion = \"1.0.0\"\nedition = \"2021\"\n[workspace]\n",
    "rs/src/lib.rs": "/// Greets with a [`String`].\npub struct Greeter(pub String);\n",
    "rs/docs/index.md": "Rust\n",
    "extensions/hello.js": 'import { definePlugin, html } from "docweave/plugin";\nexport default definePlugin({ name: "hello", api: 1, setup: () => ({ blocks: [{ name: "hello", options: { name: { kind: "text" } }, render: ({ options }) => html`<p>Hello ${options.name}</p>`, client: new URL("./hello.client.ts", import.meta.url) }] }) });\n',
    "extensions/hello.client.ts": "export default (element: HTMLElement): void => { element.title = 'ready'; };\n",
  });

  const install = (...files) => command(
    "npm",
    ["install", "--no-audit", "--no-fund", ...files],
    project,
  );

  if (process.argv.includes("--size")) {
    install(docweave.file);

    const modules = join(project, "node_modules");
    const bundler =
      (await sizeOf(join(modules, "rolldown"))) +
      (await sizeOf(join(modules, "@rolldown")));

    console.log(
      `Installed on ${process.platform}-${process.arch}: ${inMb(await sizeOf(modules))}, of which the bundler is ${inMb(bundler)}`,
    );
  }

  install(docweave.file, diagram.file, ...languages);

  console.log(command("npx", ["docweave", "build"], project).trim());

  await checkSite(join(project, "dist"));

  console.log("The packaged Docweave works");
} catch (error) {
  console.error(error.stdout ?? "", error.stderr ?? "");
  throw error;
} finally {
  await rm(work, {
    recursive: true,
    force: true,
    maxRetries: 5,
  });
}

// ----- Check the result

/**
 * Follows every link and file from every page, from a subfolder,
 * on a server that only knows about files.
 */
async function checkSite(folder) {
  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".json": "application/json",
  };

  const base = "/some/folder/";

  // ----- Start server
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");

    const path =
      decodeURIComponent(pathname.slice(base.length)) +
      (pathname.endsWith("/") ? "index.html" : "");

    const body =
      pathname.startsWith(base) && resolve(folder, path).startsWith(folder)
        ? await readFile(join(folder, path)).catch(() => undefined)
        : undefined;

    response
      .writeHead(
        body ? 200 : 404,
        { "Content-Type": types[extname(path)] ?? "application/octet-stream" },
      )
      .end(body);
  });

  await new Promise((done) => server.listen(0, "127.0.0.1", done));

  const origin = `http://127.0.0.1:${server.address().port}`;

  // ----- Discover pages
  const seen = new Set();

  // Every page, and not only the homepage, because some pages aren't linked from any other.
  const written = await readdir(folder, { recursive: true });

  const queue = written
    .filter((path) => path.endsWith("index.html"))
    .map((path) =>
      `${origin}${base}${path.replaceAll("\\", "/").replace(/index\.html$/, "")}`,
    );

  const expected = queue.length;
  let pages = 0;

  // ----- Crawl and verify
  try {
    for (let url = queue.pop(); url; url = queue.pop()) {
      if (seen.has(url)) continue;

      seen.add(url);

      if (!url.startsWith(origin)) {
        throw new Error(`The site needs another server: ${url}`);
      }

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`${response.status} for ${url}`);
      }

      const type = response.headers.get("content-type");
      const text = await response.text();
      const found = [];

      if (type === "text/html") {
        pages++;

        for (const [, tag, address] of text.matchAll(
          /<([a-z]+)[^>]*?\s(?:href|src|data-source|data-dw-client)="([^"#]+)/g,
        )) {
          // A reader may follow a link to another site, but a page can't need one.
          if (tag !== "a" || !/^https?:/.test(address)) found.push(address);
        }
      } else if (type === "text/css") {
        for (const [, address] of text.matchAll(
          /url\((?!["']?data:)["']?([^"')]+)/g,
        )) {
          found.push(address);
        }
      } else if (type === "text/javascript") {
        for (const [, address] of text.matchAll(
          /(?:from|import)\s*\(?\s*[`"'](\.{1,2}\/[^`"']+)[`"']/g,
        )) {
          found.push(address);
        }
      }

      queue.push(
        ...found.map((address) =>
          new URL(address.replaceAll("&amp;", "&"), url).href.split("#")[0],
        ),
      );
    }

    // ----- Verify expected content
    if (pages !== expected || pages < 3) {
      throw new Error(`Found ${pages} pages instead of ${expected}`);
    }

    const home = await (await fetch(`${origin}${base}`)).text();

    if (!home.includes("Hello npm")) {
      throw new Error("The local plugin's block is missing");
    }

    const symbol = await (await fetch(`${origin}${base}js/api/greeter/function-greet/`)).text();
    if (!symbol.includes("Says hello.") || !symbol.includes('type-Name/">Name</a>')) {
      throw new Error("The API reference is missing or has no links");
    }

    console.log(
      `Checked ${seen.size} addresses on ${pages} pages, served from a subfolder`,
    );
  } finally {
    server.close();
  }
}
