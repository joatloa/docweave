import { expect, test } from "vitest";
import { type SitePage, createBlockRegistry, parsePage as parse } from "@docweave/core";
import { type Output, builtInBlocks, renderPage as renderWith } from "@docweave/renderer";

const { blocks } = createBlockRegistry(builtInBlocks, []);
const parsePage = (file: string, source: string) => parse(file, source, blocks);
const renderPage = (page: SitePage, output: Output) =>
  renderWith(page, { output, blocks, regions: [], site: { name: "Site", pages: [], navigation: [] } });

const missing: string[] = [];
const output: Output = {
  page: (route, anchor) => `P${route}${anchor === undefined ? "" : `#${anchor}`}`,
  asset: (path) => `A/${path}`,
  markdown: (route) => `M${route}`,
  generated: (name) => `G/${name}`,
  root: "",
  pluginFile: () => "",
  pluginClient: () => "",
  failure: (message) => {
    throw new Error(message);
  },
  highlight: () => undefined,
  missingIcon: (name) => missing.push(name),
};
function render(source: string) {
  const { settings, contents } = parsePage("guides/a.md", source);
  const page: SitePage = { file: "guides/a.md", route: "/guides/a", title: "A", label: "A", template: "doc", visibility: "public", isGenerated: false, ...settings, contents } as SitePage;
  return renderPage(page, output);
}

test("uses the title as the heading unless the page has one", async () => {
  expect((await render("---\ntitle: A & B\n---\nText")).html).toContain("<h1>A &amp; B</h1>");
  expect((await render("# Own\n")).html.match(/<h1/g)).toHaveLength(1);
});

test("collects headings with unique IDs, across components", async () => {
  const { toc } = await render('## Set up\n\n<Callout>\n\n## Set up\n\n</Callout>\n\n### `run()` it\n\n#### Deep\n\n<Steps><Step title="Go">x</Step></Steps>');
  expect(toc).toEqual([
    { id: "set-up", level: 2, text: "Set up" },
    { id: "set-up-2", level: 2, text: "Set up" },
    { id: "run-it", level: 3, text: "run() it" },
    { id: "go", level: 3, text: "Go" },
  ]);
});

test("splits searchable text at headings", async () => {
  const { sections } = await render('Intro **bold**\n\n## One\n\n- item `code`\n\n```js\nrun();\n```\n\n<Cards><Card title="Card">Body</Card></Cards>');
  expect(sections).toEqual([
    { heading: "", text: "Intro bold" },
    { id: "one", heading: "One", text: "item code run(); Card Body" },
  ]);
});

test("resolves links and images", async () => {
  const { html } = await render('[b](./b.md#x) ![i](./_images/i.png)\n\n<Cards><Card title="c" href="../c.md" /></Cards>');
  expect(html).toContain('href="P/guides/b#x"');
  expect(html).toContain('src="A/guides/_images/i.png"');
  expect(html).toContain('href="P/c"');
});

test("never emits author HTML or script links", async () => {
  const { html } = await render('<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1))\n\n<Callout title="<b>">x</Callout>');
  expect(html).not.toMatch(/<img|<b>|href="javascript/);
});

test("every built-in component renders, and unknown icons are reported", async () => {
  const { html } = await render(
    '<Button label="b" href="/" />\n<Tabs><Tab title="t" icon="nope">x</Tab><Tab title="u" icon="brand:rust">y</Tab></Tabs>\n\n```c++ title="a<b"\nx < y\n```',
  );
  expect(html.match(/role="tabpanel"/g)).toHaveLength(2);
  expect(html).toContain("<figcaption>a&lt;b</figcaption>");
  expect(html).toContain("x &lt; y");
  expect(missing).toEqual(["nope"]);
});

test("only table cells with long text ask for room", async () => {
  const { html } = await render("| a | b |\n|---|---|\n| short | a sentence that is clearly long |");
  expect(html.match(/<t[hd] class="dw-long">/g)).toHaveLength(1);
});

test("tables are the same in Markdown, components and YAML", async () => {
  const table = "| a | b |\n|---|--:|\n| 1 | 2 |";
  const wrapped = /<div class="dw-table"[^>]*><table>[\s\S]*<\/table><\/div>/;
  expect((await render(table)).html).toMatch(wrapped);
  expect((await render(`<Callout>\n\n${table}\n\n</Callout>`)).html).toMatch(wrapped);
  const { contents } = parsePage("a.yaml", JSON.stringify({ contents: [{ type: "markdown", text: table }] }));
  const page: SitePage = { file: "a.yaml", route: "/a", title: "A", label: "A", template: "doc", visibility: "public", isGenerated: false, contents };
  expect((await renderPage(page, output)).html).toMatch(wrapped);
});

test("an example is documentation first, in Markdown and YAML", async () => {
  const body = 'Say hello.\n\n```ts title="a.ts"\nhi();\n```\n\n```output\nhello\n```';
  const { html, sections } = await render(`<Example title="Greet" symbols="hi, Bye" playground="https://x.example">\n\n${body}\n\n</Example>`);
  expect(html).toContain("<figcaption>a.ts</figcaption>");
  expect(html).toMatch(/<p>Output<\/p>[\s\S]*hello/);
  expect(html).toContain("<code>Bye</code>");
  expect(html).toContain('<a href="https://x.example">Open playground');
  expect(sections[0]!.text).toBe("Greet hi Bye Say hello. hi(); hello");
  const { contents } = parsePage("a.yaml", JSON.stringify({ contents: [{ type: "example", title: "Greet", symbols: ["hi", "Bye"], playground: "https://x.example", text: body }] }));
  const page: SitePage = { file: "a.yaml", route: "/a", title: "A", label: "A", template: "doc", visibility: "public", isGenerated: false, contents };
  expect((await renderPage(page, output)).html).toContain(html.slice(html.indexOf("<section"), html.indexOf("</section>")));
  expect((await render("<Example>\n\n```\nx\n```\n\n</Example>")).html).not.toContain("<header>");
});
