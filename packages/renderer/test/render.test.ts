import { expect, test } from "vitest";
import { type Library, type Page, type RenderedPage, createBlockRegistry, parseConfig, parseDocs, viewSite } from "@docweave/core";
import { References, builtInBlocks, renderPage } from "@docweave/renderer";

const registry = createBlockRegistry(builtInBlocks, [], []);
const references = new References();

/** Draws one page of an otherwise empty site. */
async function render(source: string, file = "guides/a.md"): Promise<Omit<RenderedPage, "html"> & { html: string }> {
  const route = `/${file.replace(/\.\w+$/, "")}`;
  const docs = parseDocs({ pages: [{ file, route }], folders: [], layouts: [] }, new Map([[file, source]]), registry, []);
  const { settings, contents } = docs.pages[0]!;
  const page: Page = { file, library: "", isListed: true, route, title: "A", label: "A", template: "doc", visibility: "public", isGenerated: false, contents };
  if (settings.title !== undefined) page.title = settings.title;

  const site = { config: parseConfig("name: Site", "folder", []), audience: "public" as const, pages: [page], tabOf: new Map(), libraries: [] as Library[] };
  site.libraries.push({ address: "", docsFolder: "docs", prefix: "", configFile: "docweave.yaml", config: site.config, tabs: [] });
  const rendered = await renderPage({
    site,
    siteView: viewSite(site),
    blocks: registry,
    plugins: [],
    references,
    highlight: () => undefined,
    publishPluginFile: () => "",
    page,
    root: "../../",
  });
  return { ...rendered, html: rendered.html.toString() };
}

test("uses the title as the heading unless the page has one", async () => {
  expect((await render("---\ntitle: A & B\n---\nText")).html).toContain("<h1>A &amp; B</h1>");
  expect((await render("# Own\n")).html.match(/<h1/g)).toHaveLength(1);
});

test("collects headings with unique IDs, across components", async () => {
  const { headings } = await render('## Set up\n\n<Callout>\n\n## Set up\n\n</Callout>\n\n### `run()` it\n\n#### Deep\n\n<Steps><Step title="Go">x</Step></Steps>');
  expect(headings).toEqual([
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
    { id: "one", heading: "One", text: "item code\nrun();\nCard\nBody" },
  ]);
});

test("a table row is one line of searchable text", async () => {
  const { sections } = await render("| Name | Use |\n|---|---|\n| `logo` | An image |\n\nAfter\nit");
  expect(sections[0]!.text).toBe("Name Use\nlogo An image\nAfter it");
});

test("resolves links and images", async () => {
  const { html } = await render('[b](./b.md#x) ![i](./_images/i.png)\n\n<Cards><Card title="c" href="../c.md" /></Cards>');
  expect(html).toContain('href="../../guides/b/#x"');
  expect(html).toContain('src="../../guides/_images/i.png"');
  expect(html).toContain('href="../../c/"');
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
  expect([...references.missingIcons.values()]).toEqual([
    { file: "guides/a.md", message: 'There is no icon called "nope"' },
  ]);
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
  const yaml = JSON.stringify({ contents: [{ type: "markdown", text: table }] });
  expect((await render(yaml, "a.yaml")).html).toMatch(wrapped);
});

test("an example is documentation first, in Markdown and YAML", async () => {
  const body = 'Say hello.\n\n```ts title="a.ts"\nhi();\n```\n\n```output\nhello\n```';
  const { html, sections } = await render(`<Example title="Greet" symbols="hi, Bye" playground="https://x.example">\n\n${body}\n\n</Example>`);
  expect(html).toContain("<figcaption>a.ts</figcaption>");
  expect(html).toMatch(/<p>Output<\/p>[\s\S]*hello/);
  expect(html).toContain("<code>Bye</code>");
  expect(html).toContain('<a href="https://x.example">Open playground');
  expect(sections[0]!.text).toBe("Greet hi Bye\nSay hello.\nhi();\nhello");
  const block = { type: "example", title: "Greet", symbols: ["hi", "Bye"], playground: "https://x.example", text: body };
  expect((await render(JSON.stringify({ contents: [block] }), "a.yaml")).html).toContain(html.slice(html.indexOf("<section"), html.indexOf("</section>")));
  expect((await render("<Example>\n\n```\nx\n```\n\n</Example>")).html).not.toContain("<header>");
});

test("a terminal copies its commands, and not what they print", async () => {
  const { html, sections } = await render('<Terminal title="Install">\n\n```\n$ npm install \\\n    "lib<1>"\nadded 1 package\n$ lib\n```\n\n</Terminal>');
  expect(html).toContain('data-text="npm install \\\n    &quot;lib&lt;1&gt;&quot;\nlib"');
  expect(html.match(/class="dw-command"/g)).toHaveLength(3);
  expect(html).toContain("</span>\nadded 1 package\n<span");
  expect(sections[0]!.text).toContain("Install");
  expect((await render("<Terminal>\n\nonly output\n\n</Terminal>")).html).not.toContain("<button");
});

test("accordions, statistics, logos and announcements", async () => {
  const { html, sections } = await render(
    '<Accordion><AccordionItem title="Why?" open>Because **so**.</AccordionItem><AccordionItem title="How?">Like this.</AccordionItem></Accordion>\n\n' +
      '<Stats><Stat value="2 ms" label="to start" /></Stats>\n\n<Logos><Logo name="GitHub" icon="brand:github" href="https://github.com" /><Logo name="Acme" image="./_acme.svg" /></Logos>\n\n' +
      '<Announcement label="New" href="./b.md" />',
  );
  expect(html).toMatch(/<details open><summary>Why\?.*<strong>so<\/strong>/s);
  expect(html.match(/<details/g)).toHaveLength(2);
  expect(html).toContain("<dt>to start</dt><dd>2 ms</dd>");
  expect(html).toMatch(/<a href="https:\/\/github.com"><svg.*<span>GitHub<\/span><\/a>/s);
  expect(html).toContain('<img src="../../guides/_acme.svg" alt="Acme">');
  expect(html).toContain('<a class="dw-announcement" href="../../guides/b/">New</a>');
  expect(sections[0]!.text).toContain("How?\nLike this.");
});
