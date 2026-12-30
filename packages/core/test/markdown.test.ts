import { expect, test } from "vitest";
import { type Block, type Problem, createBlockRegistry } from "@docweave/core";
import { builtInBlocks } from "@docweave/renderer";
import { checkBlocks } from "../src/content/check-blocks.js";
import { parseMarkdown } from "../src/content/markdown.js";
import { parsePage } from "../src/content/page.js";

const registry = createBlockRegistry(builtInBlocks, [], []);
function parse(source: string) {
  const problems: Problem[] = [];
  const { contents } = parsePage({ file: "guide.md", route: "/guide" }, source, registry, problems);
  return { contents, problems };
}

/** A compact view of the block tree: Markdown as its source, components as [name, ...children]. */
const shape = (blocks: Block[]): unknown[] =>
  blocks.map((block) => (block.kind === "markdown" ? block.source : [block.name, ...shape(block.children)]));

test("splits Markdown and nested tags", () => {
  const { contents, problems } = parse('Before\n\n<Tabs>\n  <Tab title="a">One</Tab>\n  <Tab title="b">`x`</Tab>\n</Tabs>\n\nAfter');
  expect(problems).toEqual([]);
  expect(shape(contents)).toEqual(["Before", ["tabs", ["tab", "One"], ["tab", "`x`"]], "After"]);
});

test("accepts neighbouring and self-closing tags on one line", () => {
  const { contents, problems } = parse('<Cards><Card title="a" /><Card title="b">B</Card></Cards>');
  expect(problems).toEqual([]);
  expect(shape(contents)).toEqual([["cards", ["card"], ["card", "B"]]]);
});

test.each([
  "Use Vec<String> here",
  "`<Nope>` is code",
  "```\n<Nope>\n```",
  "~~~\n<Nope>\n```\n<Nope>\n~~~",
  "````\n```\n<Nope>\n```\n````",
  "```\n```\n\n```\n<Nope>\n```",
])("leaves prose and code alone: %j", (source) => {
  const { contents, problems } = parse(source);
  expect(problems).toEqual([]);
  expect(shape(contents)).toEqual([source]);
});

test("removes the indentation of tag contents", () => {
  const { contents } = parse('<Steps>\n  <Step title="a">\n    Text\n\n    ```js\n    if (x) {\n      y();\n    }\n    ```\n  </Step>\n</Steps>');
  expect(shape(contents)).toEqual([["steps", ["step", "Text\n\n```js\nif (x) {\n  y();\n}\n```"]]]);
});

test("ignores comments", () => {
  expect(shape(parse("<!-- <Nope> -->\nText").contents)).toEqual(["Text"]);
});

test.each([
  ["---\ntitle: T\n---\n\n<Calout>x</Calout>", 5, 'Unknown component "calout". If a plugin adds it, list the plugin in docweave.yaml'],
  ["\r\n\r\n<Callout>\r\nx", 3, "<Callout> is never closed"],
  ["x\n</Callout>", 2, "</Callout> has no matching <Callout>"],
  ["<Callout type={x}>", 1, 'Can\'t read this tag. Options look like name="value"'],
  ['<Callout type="loud" />', 1, '"type" on "callout" must be one of: info, warning, danger, success'],
  ['<Callout size="1" />', 1, '"callout" has no "size" option'],
  ['<Callout constructor="1" />', 1, '"callout" has no "constructor" option'],
  ['<Tab title="a" />', 1, '"tab" must be directly inside "tabs"'],
  ["<Tabs>\ntext\n</Tabs>", 2, '"tabs" can only contain "tab"'],
  ['<Button label="x" href="java&#9;script:x" />', undefined, undefined],
  ['<Button label="x" href="javascript:x" />', 1, "\"href\" on \"button\" uses a link type that isn't allowed: javascript:x"],
  ["---\ntitel: x\n---\n", 2, 'Unknown setting "titel"'],
])("reports mistakes with a line: %j", (source, line, message) => {
  const { problems } = parse(source);
  expect(problems).toEqual(message === undefined ? [] : [{ file: "guide.md", line, message }]);
});

test("checking blocks converts options and drops mistakes, without changing what it was given", () => {
  const problems: Problem[] = [];
  const written = parseMarkdown('<Example symbols="a, b" />\n<Cards><Card /><Card title="ok" /></Cards>\n<Nope />', "guide.md", problems);
  const before = structuredClone(written);
  const checked = checkBlocks(written, registry, "guide.md", problems);
  expect(shape(checked)).toEqual([["example"], ["cards", ["card"]]]);
  expect(checked[0]).toMatchObject({ options: { symbols: ["a", "b"] } });
  expect(problems.map(({ message }) => message)).toEqual([
    '"card" needs "title"',
    'Unknown component "nope". If a plugin adds it, list the plugin in docweave.yaml',
  ]);
  expect(written).toEqual(before);
});
