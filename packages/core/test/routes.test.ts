import { expect, test } from "vitest";
import { type Problem, fileToRoute, planRoutes, resolveLink } from "@docweave/core";

const routes = (...paths: string[]) => planRoutes(paths, []).pages.map(({ route }) => route);
function messages(...paths: string[]): string[] {
  const problems: Problem[] = [];
  planRoutes(paths, problems);
  return problems.map(({ file, message }) => `${file}: ${message}`);
}

test.each([
  ["index.md", "/"],
  ["faq.md", "/faq"],
  ["guides/index.yaml", "/guides"],
  ["guides/auth.json", "/guides/auth"],
  ["guides/auth/oauth/google.md", "/guides/auth/oauth/google"],
  ["(learn)/guides/auth.md", "/guides/auth"],
  ["guides/(advanced)/cache.md", "/guides/cache"],
  ["v1.2.md", "/v1.2"],
  ["layout.md", "/layout"],
  ["page.md", "/page"],
  ["guides/layout.yaml", undefined],
  ["_drafts/idea.md", undefined],
  ["guides/_idea.md", undefined],
  ["guides/diagram.png", undefined],
])("%s has the address %s", (file, route) => {
  expect(fileToRoute(file)).toBe(route);
  expect(routes(file)).toEqual(route === undefined ? [] : [route]);
});

test("folders are found from the pages inside them", () => {
  const { folders, layouts } = planRoutes(["(learn)/a/b/c.md", "empty/_image.png", "empty/layout.yaml"], []);
  expect(folders).toEqual([
    { path: "", route: "/", isGroup: false },
    { path: "(learn)", route: "/", isGroup: true },
    { path: "(learn)/a", route: "/a", isGroup: false },
    { path: "(learn)/a/b", route: "/a/b", isGroup: false },
  ]);
  expect(layouts).toEqual(["empty/layout.yaml"]);
});

test.each([
  [["auth.md", "auth.yaml"], 'auth.yaml: "auth.md" and "auth.yaml" share the address /auth'],
  [["(a)/auth.md", "(b)/auth.md"], '(b)/auth.md: "(a)/auth.md" and "(b)/auth.md" share the address /auth'],
  [
    ["auth.md", "auth/oauth.md"],
    'auth.md: "auth.md" and the folder "auth/" share the address /auth. Move the page to "auth/index.md"',
  ],
  [["(a)/x/1.md", "(b)/x/2.md"], '(b)/x/: "(a)/x/" and "(b)/x/" share the address /x'],
  [["(a)/index.md"], "(a)/index.md: A group has no address, so (a) can't have an index"],
  [["index/a.md"], 'index/a.md: A folder can\'t be called "index"'],
  [["[id].md"], '[id].md: Names can\'t start with "["'],
  [["a.yml"], "a.yml: Use the .yaml extension: a.yaml"],
  [["docweave.yaml"], "docweave.yaml: docweave.yaml belongs next to the docs folder, not inside it"],
])("reports %j", (paths, message) => {
  expect(messages(...paths)).toEqual([message]);
});

test("addresses that differ only in capitals conflict", () => {
  expect(messages("Auth.md", "auth.md")[0]).toContain("differ only in capitals");
});

test.each([
  ["./auth.md", { kind: "page", route: "/guides/auth" }],
  ["../index.md", { kind: "page", route: "/" }],
  ["../(learn)/a.md#set-up", { kind: "page", route: "/a", anchor: "set-up" }],
  ["/concepts/life", { kind: "page", route: "/concepts/life" }],
  ["./advanced/", { kind: "page", route: "/guides/advanced" }],
  ["..", { kind: "page", route: "/" }],
  ["/v1.2", { kind: "page", route: "/v1.2" }],
  ["#here", { kind: "page", route: "/guides/start", anchor: "here" }],
  ["./_images/a%20b.png", { kind: "asset", file: "guides/_images/a b.png", path: "guides/_images/a b.png" }],
  ["../../README.md", { kind: "asset", file: "../README.md", path: "../README.md" }],
  ["https://example.com/a.md", { kind: "external", url: "https://example.com/a.md" }],
])("resolves the link %s", (href, target) => {
  expect(resolveLink(href, "guides/start.md")).toEqual(target);
});

const place = (address: string, folder: string) => ({ address, docsFolder: `${folder}/docs`, prefix: `${folder}/docs/`, configFile: `${folder}/docweave.yaml` });
const PLACES = [{ address: "", docsFolder: "./docs", prefix: "", configFile: "docweave.yaml" }, place("core", "packages/core"), place("net", "../networking")];

test.each([
  // From a library, to itself
  ["packages/core/docs/guides/a.md", "./b.md#x", { kind: "page", route: "/core/guides/b", anchor: "x" }],
  ["packages/core/docs/guides/a.md", "/install", { kind: "page", route: "/core/install" }],
  ["packages/core/docs/guides/a.md", "../index.md", { kind: "page", route: "/core" }],
  ["packages/core/docs/guides/a.md", "#here", { kind: "page", route: "/core/guides/a", anchor: "here" }],
  ["packages/core/docs/guides/a.md", "../_logo.svg", { kind: "asset", file: "packages/core/docs/_logo.svg", path: "core/_logo.svg" }],
  ["packages/core/docweave.yaml", "changelog.md", { kind: "page", route: "/core/changelog" }],
  // Between docs folders
  ["packages/core/docs/guides/a.md", "../../../../docs/choosing.md", { kind: "page", route: "/choosing" }],
  ["packages/core/docs/a.md", "../../../../networking/docs/retries.md", { kind: "page", route: "/net/retries" }],
  ["index.md", "../packages/core/docs/", { kind: "page", route: "/core" }],
  ["index.md", "../packages/core/docs/_a.png", { kind: "asset", file: "packages/core/docs/_a.png", path: "core/_a.png" }],
  // To no docs folder
  ["packages/core/docs/a.md", "../README.md", { kind: "asset", file: "../README.md", path: "../README.md" }],
])("with libraries, %s links to %s", (from, href, target) => {
  expect(resolveLink(href, from, PLACES)).toEqual(target);
});
