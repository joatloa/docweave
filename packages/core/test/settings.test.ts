import { expect, test } from "vitest";
import { type Problem, type SiteConfig, createBlockRegistry, parseConfig as config, parseLibraryConfig } from "@docweave/core";
import { builtInBlocks } from "@docweave/renderer";
import { parseLayout as layout } from "../src/config/layout.js";
import { parsePage as page } from "../src/content/page.js";

const registry = createBlockRegistry(builtInBlocks, [], []);

/** Collects the problems beside the result. */
function collect<T extends object>(parse: (problems: Problem[]) => T): T & { problems: Problem[] } {
  const problems: Problem[] = [];
  return { ...parse(problems), problems };
}
const parsePage = (file: string, source: string) =>
  collect((problems) => page({ file, route: "/a" }, source, registry, problems));
const parseLayout = (file: string, source: string) => collect((problems) => layout(file, source, problems));
const parseConfig = (source: string): { config: SiteConfig; problems: Problem[] } =>
  collect((problems) => ({ config: config(source, "folder", problems) }));

test("YAML, JSON and Markdown produce the same components", () => {
  const contents = (file: string, source: string) =>
    JSON.parse(JSON.stringify(parsePage(file, source).contents, (key, value) => (key === "line" ? undefined : value)));
  const expected = contents("a.md", '<Callout type="info">Hi</Callout>');
  expect(contents("a.yaml", "contents:\n  - { type: callout, text: Hi }")).toEqual([{ ...expected[0], options: {} }]);
  expect(
    contents("a.json", '{\n\t"contents": [\n\t\t{ "type": "callout", "contents": [{ "type": "markdown", "text": "Hi" }] }\n\t]\n}'),
  ).toEqual([{ ...expected[0], options: {} }]);
});

test.each([
  ["a.yaml", "title: A\ncontents:\n  - type: cards\n    contents:\n      - type: card\n", 5, '"card" needs "title"'],
  ["a.yaml", "contents: 3", 1, "`contents` must be a list"],
  ["a.json", '{ "openapi": "3.1" }', undefined, 'This page has no `contents`. If it is data and not a page, start its name with "_"'],
  ["a.md", "---\nvisibility: secret\n---\n", 2, '"visibility" must be one of: public, internal, private'],
  ["a.md", "---\norder: 3\n---\n", 2, '"order" goes in the folder\'s layout.yaml'],
])("reports page mistakes: %s %j", (file, source, line, message) => {
  expect(parsePage(file, source).problems).toContainEqual({ file, ...(line !== undefined && { line }), message });
});

test("invalid YAML is a problem, not a crash", () => {
  expect(parsePage("a.yaml", "title: [").problems.length).toBeGreaterThan(0);
  expect(parseLayout("layout.yaml", "- a list").problems.length).toBeGreaterThan(0);
  expect(parseConfig("name: [").problems.length).toBeGreaterThan(0);
});

test.each([
  ["g/layout.yaml", "template: page", '"template" goes under "defaults", because it applies to the pages below'],
  ["g/layout.yaml", "order: installation", '"order" must be a list'],
  ["g/layout.yaml", "order: [1]", '"order" lists names of files and folders'],
  ["g/layout.yaml", "defaults: { title: X }", 'Unknown setting "title"'],
  ["layout.yaml", "tab: true", '"tab" has no effect in the docs folder itself'],
])("reports layout mistakes: %s %j", (file, source, message) => {
  expect(parseLayout(file, source).problems).toEqual([{ file, line: 1, message }]);
});

test.each([
  ["nav: []", '"nav" is gone. Pages are found automatically; set their order in layout.yaml'],
  ["url: example.com", '"url" must start with https://'],
  ["accent: red", '"accent" is now under "theme", in "colors"'],
  ["theme: { colors: { accent: 'red}body{' } }", '"accent" must be a colour, or have a "light" and a "dark" colour'],
  ["theme: { colors: { accent: { light: red } } }", '"accent" must be a colour, or have a "light" and a "dark" colour'],
  ["theme: { sizes: { corners: round } }", '"corners" must be a size, such as 16px or 1rem'],
  ["theme: { fonts: { heading: Inter } }", 'Unknown setting "heading". fonts has: body, code'],
  ["plugins: [3]", "A plugin is a file or package name, or has a `use`"],
  ["action: { label: A, href: 'javascript:x' }", "This link type isn't allowed: javascript:x"],
  ["links: 3", '"links" must be a list'],
  ["animations: false", '"animations" must be a group of settings'],
  ["animations: { enabled: maybe }", '"enabled" must be true or false'],
  ["animations: { speed: 2 }", 'Unknown setting "speed"'],
  ["colour: red", 'Unknown setting "colour"'],
])("reports site mistakes: %j", (source, message) => {
  expect(parseConfig(source).problems).toEqual([{ file: "docweave.yaml", line: 1, message }]);
});

test("every site setting is optional", () => {
  expect(parseConfig("")).toEqual({ config: { name: "folder", libraries: [], theme: {}, plugins: [], animations: { enabled: true }, links: [], social: [], docs: "docs", out: "dist" }, problems: [] });
  expect(parseConfig("social: [{ icon: discord, href: https://d.example }]").config.social).toEqual([
    { icon: "discord", href: "https://d.example", label: "Discord" },
  ]);
});

test("theme settings become the documented CSS properties", () => {
  const { config, problems } = parseConfig(
    "theme:\n  colors: { accent: '#5b5bd6', text: { light: black, dark: 'rgb(250 250 250)' } }\n  fonts: { body: Inter, code: 'Fira Code, monospace' }\n  sizes: { corners: 0, content: 48rem }",
  );
  expect(problems).toEqual([]);
  expect(config.theme).toEqual({
    "--dw-color-accent": "#5b5bd6",
    "--dw-color-text": "light-dark(black, rgb(250 250 250))",
    "--dw-font-body": "Inter, sans-serif",
    "--dw-font-code": "Fira Code, monospace",
    "--dw-size-corners": "0",
    "--dw-size-content": "48rem",
  });
});

test("libraries are folders, whose names are their addresses", () => {
  const { problems, libraries } = (() => {
    const found: Problem[] = [];
    const yaml = "libraries:\n  - ./packages/core/\n  - { folder: packages/acme-net, address: net }\n  - other/Core\n  - .\n  - { address: x }\n  - { folder: a/b, address: a/b }\n  - _hidden";
    return { libraries: config(yaml, "folder", found).libraries, problems: found };
  })();
  expect(libraries).toEqual([
    { folder: "packages/core", address: "core", line: 2 },
    { folder: "packages/acme-net", address: "net", line: 3 },
  ]);
  expect(problems.map(({ line }) => line)).toEqual([4, 5, 6, 7, 8]);
});

test("a library's file can't change the whole site", () => {
  const found: Problem[] = [];
  expect(parseLibraryConfig("name: Core\ntheme: {}\nlibraries: [a]", "core/docweave.yaml", "x", found).name).toBe("Core");
  expect(found.map(({ file, line, message }) => `${file}:${line}: ${message}`)).toEqual([
    `core/docweave.yaml:2: "theme" applies to the whole site, so it goes in the project's docweave.yaml`,
    "core/docweave.yaml:3: A library can't have libraries of its own. List them in the project's docweave.yaml",
  ]);
});
