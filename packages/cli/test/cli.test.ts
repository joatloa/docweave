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

async function write(files: Record<string, string>): Promise<void> {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), text);
  }
}
const read = (file: string) => readFile(join(root, file), "utf8");
async function allText(folder: string): Promise<string> {
  const entries = await readdir(join(root, folder), { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile() && !entry.name.endsWith(".woff2"));
  return (await Promise.all(files.map(async (file) => file.name + (await readFile(join(file.parentPath, file.name), "utf8"))))).join("\n");
}

test("build writes a page for every route, with links that work in any subfolder", async () => {
  await write({
    "docs/index.md": "[Auth](./guides/(more)/auth.md#set-up)",
    "docs/guides/(more)/auth.md": "## Set up\n\n[Home](../../index.md) ![Login](../_images/log in.png)".replace("log in", "log%20in"),
    "docs/guides/_images/log in.png": "png",
  });
  expect(await run(["build", root])).toBe(0);
  expect(await read("dist/index.html")).toContain('href="./guides/auth/#set-up"');
  const auth = await read("dist/guides/auth/index.html");
  expect(auth).toContain('<a href="../../">Home</a>');
  expect(auth).toContain('src="../../guides/_images/log%20in.png"');
  expect(auth).toContain('src="../../_docweave/docweave.js"');
  expect(await read("dist/guides/_images/log in.png")).toBe("png");
  expect(await read("dist/guides/index.html")).toContain("Auth");
  expect(await read("dist/guides/auth.md")).toContain("## Set up");
  expect(JSON.parse(await read("dist/_docweave/manifest.json"))).toMatchObject({ version: 1, tabs: [{ label: "Home" }, { label: "Docs" }] });
});

test("nothing private or unused reaches the output", async () => {
  await write({
    "docs/index.md": "Hello",
    "docs/layout.yaml": "order: [plans, team]",
    "docs/plans/layout.yaml": "title: SECRET folder\ndefaults: { visibility: private }",
    "docs/plans/one.md": "---\ntitle: SECRET title\nicon: star\n---\n## SECRET heading\n\n![x](./_SECRET.svg)",
    "docs/plans/_SECRET.svg": "SECRET image",
    "docs/team.md": "---\nvisibility: internal\n---\nINTERNAL",
    "docs/_drafts/SECRET.md": "SECRET draft",
    "docs/hidden.md": "---\nvisibility: unlisted\n---\nUNLISTED",
  });
  expect(await run(["build", root])).toBe(0);
  const publicText = await allText("dist");
  expect(publicText).not.toMatch(/SECRET|INTERNAL|plans/);
  expect(await read("dist/_docweave/search.json")).not.toContain("UNLISTED");
  expect(await read("dist/hidden/index.html")).toContain("noindex");

  expect(await run(["build", root, "--internal"])).toBe(0);
  expect(await allText("dist-internal")).toContain("INTERNAL");
  expect(await allText("dist-internal")).not.toContain("SECRET");
  // The public site is still there, exactly as it was.
  expect(await allText("dist")).toBe(publicText);
});

test("an internal build can't be mistaken for the public site", async () => {
  await write({
    "docs/index.md": "Hello",
    "docs/guides/team.md": "---\nvisibility: internal\n---\n",
    "docweave.yaml": "url: https://public.example/lib/\nout: site",
  });
  expect(await run(["build", root, "--internal"])).toBe(0);
  expect(await readdir(root)).not.toContain("site");
  for (const page of ["index.html", "guides/index.html", "guides/team/index.html"]) expect(await read(`site-internal/${page}`)).toContain("noindex");
  expect(await readdir(join(root, "site-internal"))).not.toContain("sitemap.xml");
  expect(await allText("site-internal")).not.toContain("public.example");

  expect(await run(["build", root, "--internal", "--out", "elsewhere"])).toBe(0);
  expect(await read("elsewhere/guides/team/index.html")).toContain("noindex");
});

test("a mistake anywhere stops the build and keeps the last one", async () => {
  await write({ "docs/index.md": "Good" });
  expect(await run(["build", root])).toBe(0);
  await write({
    "docs/index.md": "[a](./nope.md) [b](#nope) ![c](./c.png) [d](../LICENSE) [e](./secret.md)",
    "docs/secret.md": "---\nvisibility: private\nicon: nope\n---\n",
    "docweave.yaml": "links: [{ label: L, href: lost.md }]",
  });
  output = [];
  expect(await run(["build", root])).toBe(1);
  expect(output.sort()).toEqual(
    [
      "1 pages, 6 problems",
      "docweave.yaml: Link to /lost, which is not a page on this site",
      "index.md: Link to /#nope, but that page has no such heading",
      "index.md: Link to /nope, which is not a page on this site",
      "index.md: Link to /secret, which is not a page on this site",
      "index.md: Link to a file outside the docs folder: ../LICENSE",
      "index.md: Missing file: c.png",
    ].sort(),
  );
  expect(await read("dist/index.html")).toContain("Good");
});

test("build removes old pages but never someone else's files", async () => {
  await write({ "docs/index.md": "", "docs/old.md": "", "lib/keep.js": "mine" });
  expect(await run(["build", root])).toBe(0);
  await rm(join(root, "docs/old.md"));
  expect(await run(["build", root])).toBe(0);
  expect(await readdir(join(root, "dist"))).not.toContain("old");

  expect(await run(["build", root, "--out", "lib"])).toBe(1);
  expect(await read("lib/keep.js")).toBe("mine");
  for (const out of [".", "docs", "docs/site", ".."]) expect(await run(["build", root, "--out", out])).toBe(1);
  expect(await read("docs/index.md")).toBe("");
});

test("the 404 page and sitemap use the site's address", async () => {
  await write({ "docs/index.md": "", "docs/a.md": "", "docweave.yaml": "url: https://x.example/lib/", "docs/_public/robots.txt": "ok" });
  expect(await run(["build", root])).toBe(0);
  expect(await read("dist/404.html")).toContain('href="/lib/_docweave/docweave.css"');
  expect(await read("dist/sitemap.xml")).toContain("<loc>https://x.example/lib/a/</loc>");
  expect(await read("dist/a/index.html")).toContain('<link rel="canonical" href="https://x.example/lib/a/">');
  expect(await read("dist/robots.txt")).toBe("ok");
});

test("only sections that hold the current page are marked active", async () => {
  await write({ "docs/a/one.md": "", "docs/a/deep/two.md": "", "docs/a/other/x.md": "", "docs/b/three.md": "" });
  expect(await run(["build", root])).toBe(0);
  const active = async (file: string) => {
    const sidebar = (await read(file)).split('<aside class="dw-sidebar"')[1]!;
    return [...sidebar.matchAll(/dw-nav-section dw-active"[^>]*><summary>([^<]*)/g)].map((match) => match[1]);
  };
  expect(await active("dist/a/deep/two/index.html")).toEqual(["A", "Deep"]);
  expect(await active("dist/b/index.html")).toEqual(["B"]);
});

test("animations can be turned off for the whole site", async () => {
  await write({ "docs/index.md": "" });
  expect(await run(["build", root])).toBe(0);
  expect(await read("dist/index.html")).not.toContain("data-animations");
  await write({ "docweave.yaml": "animations:\n  enabled: false" });
  expect(await run(["build", root])).toBe(0);
  expect(await read("dist/index.html")).toContain('<html lang="en" data-animations="off">');
  expect(await read("dist/_docweave/docweave.css")).not.toContain("@view-transition");
});

test("only fonts that the site uses are loaded early", async () => {
  const preloaded = async () => [...(await read("dist/a/index.html")).matchAll(/rel="preload" href="([^"]+)"/g)].map((match) => match[1]);
  await write({ "docs/index.md": "", "docs/a.md": "" });
  expect(await run(["build", root])).toBe(0);
  expect(await preloaded()).toEqual(["../_docweave/fonts/geist.woff2", "../_docweave/fonts/geist-mono.woff2"]);
  await write({ "docweave.yaml": "theme: { fonts: { body: Inter } }" });
  expect(await run(["build", root])).toBe(0);
  expect(await preloaded()).toEqual(["../_docweave/fonts/geist-mono.woff2"]);
});

test("a missing docs folder is explained", async () => {
  expect(await run(["build", root])).toBe(1);
  expect(output[0]).toContain("There is no docs folder at");
});

test("dev serves from memory, updates when files change and shows mistakes", async () => {
  await write({ "docweave.yaml": "url: https://x.example/lib", "docs/index.md": "One", "docs/guides/a.md": "---\nvisibility: private\n---\nDraft", "secret.txt": "no" });
  const { server, close } = await createDevServer(root);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const get = async (path: string) => {
    const response = await fetch(base + path, { redirect: "manual" });
    return { status: response.status, location: response.headers.get("location"), text: await response.text() };
  };
  try {
    expect((await get("/")).text).toContain("One");
    expect(await get("/guides/a")).toMatchObject({ status: 302, location: "/guides/a/" });
    expect((await get("/guides/a/")).text).toContain("Draft");
    expect(await get("/nope/")).toMatchObject({ status: 404, text: expect.stringContaining("Page not found") });
    // The preview is at the root, even if the site will be in a subfolder.
    expect((await get("/nope/")).text).toContain('href="/_docweave/docweave.css"');
    expect((await get("/..%2fsecret.txt")).status).toBe(404);

    await write({ "docs/new-page.md": "[x](./gone.md)" });
    await vi.waitFor(async () => expect((await get("/new-page/")).status).toBe(200), { timeout: 8000, interval: 50 });
    expect((await get("/")).text).toContain("new-page.md: Link to /gone");
    expect((await get("/_docweave/manifest.json")).text).toContain("/new-page");
    expect(await readdir(root)).not.toContain("dist");
  } finally {
    close();
  }
}, 15000);
