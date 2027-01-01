import { expect, test } from "vitest";
import {
  type NavItem,
  type Problem,
  type SiteOptions,
  buildSite,
  createManifest,
  pagesIn,
  parseConfig,
  parseDocs,
  planRoutes,
  viewSite,
} from "@docweave/core";

const PREVIEW: SiteOptions = { audience: "public", isPreview: true };

function site(files: Record<string, string>, options = PREVIEW, config = "name: Site") {
  const problems: Problem[] = [];
  const docs = parseDocs(planRoutes(Object.keys(files), []), new Map(Object.entries(files)), new Map(), []);
  const settings = parseConfig(config, "folder", []);
  const project = { address: "", docsFolder: "docs", prefix: "", configFile: "docweave.yaml", config: settings, docs };
  const result = buildSite(settings, [project], options, problems);
  return { ...result, tabs: result.libraries[0]!.tabs, problems };
}
const manifest = (result: ReturnType<typeof site>) => createManifest(viewSite(result));
const outline = (items: NavItem[]): unknown[] =>
  items.map((item) => (item.kind === "page" ? item.page.label : [item.folder.title, ...outline(item.folder.items)]));
const tabs = (files: Record<string, string>) => site(files).tabs.map(({ label, items }) => [label, ...outline(items)]);
const matter = (yaml: string) => `---\n${yaml}\n---\n`;

test("folders become sections at any depth, with the index first", () => {
  expect(tabs({ "index.md": "", "zoo.md": "", "guides/b.md": "", "guides/index.md": "", "guides/deep/er/x.md": "" })).toEqual([
    ["Home", "Home"],
    ["Docs", ["Guides", "Overview", "B", ["Deep", ["Er", "X"]]], "Zoo"],
  ]);
});

test("a page's title, label and icon come from the page", () => {
  const { pages } = site({ "a.md": matter("title: Long title\nlabel: Short\nicon: key\ndescription: D"), "first-app.md": "" });
  expect(pages[0]).toMatchObject({ title: "Long title", label: "Short", icon: "key", description: "D" });
  expect(pages[1]).toMatchObject({ title: "First app", label: "First app" });
});

test.each([
  ["", ["Faq", "Installation", "Part 2", "Part 10", ["Sub", "X"]]],
  ['order: [installation, "...", faq]', ["Installation", "Part 2", "Part 10", ["Sub", "X"], "Faq"]],
  ["order: [sub, installation]", [["Sub", "X"], "Installation", "Faq", "Part 2", "Part 10"]],
  ['order: ["...", installation]', ["Faq", "Part 2", "Part 10", ["Sub", "X"], "Installation"]],
])("orders pages and folders with %j", (layout, expected) => {
  const files = { "g/layout.yaml": layout, "g/faq.md": "", "g/installation.md": "", "g/part-10.md": "", "g/part-2.md": "", "g/sub/x.md": "" };
  expect(tabs(files)).toEqual([["Docs", ["G", ...expected]]]);
});

test("reports mistakes in order, with the line", () => {
  const { problems } = site({ "layout.yaml": "order:\n  - gone\n  - a.md\n  - a\n  - a\n  - index", "a.md": "", "index.md": "" });
  expect(problems).toEqual([
    { file: "layout.yaml", line: 2, message: '"gone" is not a page or folder here' },
    { file: "layout.yaml", line: 3, message: 'Write "a" without the extension or slash' },
    { file: "layout.yaml", line: 5, message: '"a" is in "order" twice' },
    { file: "layout.yaml", line: 6, message: 'The index always comes first, so it isn\'t listed in "order"' },
  ]);
});

test("groups organise the sidebar without adding to addresses", () => {
  const files = { "(learn)/layout.yaml": "title: Learn it\ntab: true", "(learn)/tutorials/one.md": "", "other.md": "" };
  expect(tabs(files)).toEqual([
    ["Learn it", ["Tutorials", "One"]],
    ["Docs", "Other"],
  ]);
  expect(site(files).pages.map(({ route }) => route).sort()).toEqual(["/", "/other", "/tutorials", "/tutorials/one"]);
});

test("tabs are opt-in, follow the root order and only work at the top level", () => {
  const files = {
    "layout.yaml": "title: Guides\norder: [api, a, news]",
    "index.md": matter("label: Readme"),
    "a.md": "",
    "news.md": matter("tab: true"),
    "api/layout.yaml": "tab: true",
    "api/x.md": "",
    "api/deep/layout.yaml": "tab: true",
    "api/deep/y.md": matter("tab: true"),
  };
  expect(site(files).tabs.map(({ label }) => label)).toEqual(["Readme", "Api", "Guides", "News"]);
  expect(site(files).problems.map(({ file }) => file)).toEqual(["api/deep/layout.yaml", "api/deep/y.md"]);
});

test("defaults are inherited, replaced by nearer values, and folder settings are not inherited", () => {
  const files = {
    "layout.yaml": "defaults:\n  template: page\n  hero: { title: Root, description: D }",
    "a/layout.yaml": "icon: star\ndefaults: { template: landing }",
    "a/one.md": "",
    "a/two.md": matter("template: doc"),
    "a/b/layout.yaml": "defaults: { hero: { title: Nested } }",
    "a/b/three.md": "",
    "four.md": "",
  };
  const byFile = Object.fromEntries(site(files).pages.map((page) => [page.file, page]));
  expect(byFile["a/one.md"]).toMatchObject({ template: "landing", hero: { title: "Root", file: "layout.yaml" } });
  expect(byFile["a/one.md"]!.icon).toBeUndefined();
  expect(byFile["a/two.md"]).toMatchObject({ template: "doc" });
  expect(byFile["a/b/three.md"]).toMatchObject({ template: "landing", hero: { title: "Nested", file: "a/b/layout.yaml" } });
  expect(byFile["a/b/three.md"]!.hero!.description).toBeUndefined();
  expect(byFile["four.md"]).toMatchObject({ template: "page" });
});

test("the strictest visibility wins, and excluded pages leave no trace", () => {
  const files = {
    "layout.yaml": "order: [secret, open]",
    "secret/layout.yaml": "title: Hush\ndefaults: { visibility: private }",
    "secret/plan.md": matter("title: Hush plan\nvisibility: public"),
    "open.md": "",
    "quiet.md": matter("listed: false"),
  };
  const result = site(files, { audience: "internal" });
  expect(result.problems).toEqual([]);
  expect(result.pages.map(({ route }) => route).sort()).toEqual(["/", "/open", "/quiet"]);
  expect(JSON.stringify([manifest(result), result.pages])).not.toMatch(/hush|secret/i);
  expect(result.tabs.flatMap(pagesIn).map(({ route }) => route)).toEqual(["/open"]);
});

test("visibility, audience and preview are separate", () => {
  const files = {
    "a.md": "",
    "b.md": matter("listed: false"),
    "c.md": matter("visibility: internal"),
    "d.md": matter("visibility: private"),
  };
  const written = (options: SiteOptions) => {
    const { pages, config } = site(files, options, "url: https://x.example");
    const isWritten = pages.filter(({ isGenerated }) => !isGenerated);
    return [isWritten.map(({ route }) => route).join(" "), config.url];
  };
  expect(written({ audience: "public" })).toEqual(["/a /b", "https://x.example"]);
  expect(written({ audience: "internal" })).toEqual(["/a /b /c", undefined]);
  // A preview changes what the author sees, and not who the site is for.
  expect(written({ audience: "public", isPreview: true })).toEqual(["/a /b /c /d", "https://x.example"]);
});

test("a page can be both internal and unlisted, and can't be listed in an unlisted folder", () => {
  const files = {
    "team/layout.yaml": "defaults: { visibility: internal, listed: false }",
    "team/a.md": matter("listed: true"),
    "open.md": "",
  };
  expect(site(files, { audience: "public" }).pages.map(({ route }) => route).sort()).toEqual(["/", "/open"]);
  const internal = site(files, { audience: "internal" });
  expect(internal.pages.find(({ route }) => route === "/team/a")).toMatchObject({ visibility: "internal", isListed: false });
  expect(internal.tabs.flatMap(pagesIn).map(({ route }) => route)).toEqual(["/open"]);
});

test("a public page may explain the library's internals", () => {
  const files = { "internals/layout.yaml": "title: Internals", "internals/private-api.md": matter("title: Internal design") };
  const { pages, tabs: shown } = site(files, { audience: "public" });
  expect(pages.find(({ route }) => route === "/internals/private-api")).toMatchObject({ visibility: "public" });
  expect(shown.flatMap(pagesIn).map(({ title }) => title)).toEqual(["Internal design"]);
});

test("a folder without an index gets a generated page outside the sidebar", () => {
  const result = site({ "guides/a.md": matter("title: A\ndescription: About A"), "guides/more/b.md": "" });
  const overview = result.pages.find(({ route }) => route === "/guides")!;
  expect(overview.isGenerated).toBe(true);
  const [cards] = overview.contents;
  const options = cards?.kind === "component" && cards.children.map((card) => card.kind === "component" && card.options);
  expect(options).toEqual([
    { title: "A", href: "/guides/a" },
    { title: "More", href: "/guides/more" },
  ]);
  expect(result.tabs.flatMap(pagesIn)).not.toContain(overview);
  expect(result.tabOf.get(overview)?.label).toBe("Docs");
});

test("an unlisted index is not replaced by a generated page", () => {
  const { pages } = site({ "guides/index.md": matter("listed: false"), "guides/a.md": "" });
  expect(pages.filter(({ route }) => route === "/guides")).toHaveLength(1);
});

test("the manifest describes listed pages and the navigation", () => {
  const result = site({ "index.md": "", "g/layout.yaml": "icon: star", "g/a.md": matter("description: D") });
  expect(manifest(result)).toEqual({
    version: 1,
    name: "Site",
    pages: [
      { route: "/", title: "Home" },
      { route: "/g/a", title: "A", description: "D" },
    ],
    tabs: [
      { label: "Home", items: [{ route: "/", label: "Home" }] },
      { label: "Docs", items: [{ title: "G", icon: "star", route: "/g", items: [{ route: "/g/a", label: "A" }] }] },
    ],
  });
});

test("plugins see missing values as absent, never as undefined", () => {
  const { pages, navigation } = viewSite(site({ "g/a.md": "", "(h)/b.md": "" }));
  expect(Object.keys(pages[0]!)).toEqual(["route", "title"]);
  expect(navigation[0]!.items.map((item) => Object.keys(item))).toEqual([
    ["title", "route", "items"],
    ["title", "items"],
  ]);
});

test("a large, deep site is planned quickly", () => {
  const files: Record<string, string> = {};
  for (let index = 0; index < 5000; index++) files[`a${index % 10}/b${index % 7}/c${index % 5}/d/p${index}.md`] = "";
  const start = performance.now();
  expect(site(files).pages.length).toBeGreaterThan(5000);
  expect(performance.now() - start).toBeLessThan(3000);
});
