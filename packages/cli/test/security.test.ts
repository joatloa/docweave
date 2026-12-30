import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { run } from "../src/index.js";

// These use only the command and its output, so they hold for any internal design.

let root: string;
let messages: string[];

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "docweave-"));
  messages = [];
  for (const method of ["log", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation((line: string) => void messages.push(line));
  }
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

async function build(files: Record<string, string>): Promise<number> {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), text);
  }
  return run(["build", root]);
}

const read = (file: string) => readFile(join(root, "dist", file), "utf8");

/** Closes an attribute of either kind, closes a tag, and starts a script. */
const HOSTILE = `"'></title></script><script>hacked()</script><img src=x onerror=hacked()>&amp;`;
const quoted = JSON.stringify(HOSTILE);

/** Every tag in a page, without the text between tags. */
const tagsOf = (page: string) => page.match(/<[a-z!/][^>]*>/gi) ?? [];

/** The names in a tag. What a quoted value contains can't do harm. */
const withoutValues = (tag: string) => tag.replace(/"[^"]*"/g, '""');

function expectHarmless(page: string): void {
  expect(page).toContain("&lt;script&gt;hacked()");
  expect(page).not.toMatch(/<script>hacked|<img src=x/);
  for (const tag of tagsOf(page)) expect(withoutValues(tag)).not.toMatch(/\son\w+=/i);
}

test("text from settings can't become HTML", async () => {
  const code = await build({
    "docweave.yaml": JSON.stringify({
      name: HOSTILE,
      description: HOSTILE,
      url: `https://x.example/${HOSTILE}`,
      repository: `https://x.example/${HOSTILE}`,
      action: { label: HOSTILE, href: `https://x.example/${HOSTILE}` },
      links: [{ label: HOSTILE, href: `https://x.example/${HOSTILE}` }],
      social: [{ icon: "github", label: HOSTILE, href: `https://x.example/${HOSTILE}` }],
    }),
    "docs/layout.yaml": `title: ${quoted}`,
    "docs/index.md": "---\ntemplate: landing\n---\n",
    "docs/a.md": "",
    "docs/folder/layout.yaml": `title: ${quoted}`,
    "docs/folder/b.md": "",
  });
  expect(messages.filter((line) => line.includes(": "))).toEqual([]);
  expect(code).toBe(0);
  for (const page of ["index.html", "a/index.html", "folder/index.html", "404.html"]) expectHarmless(await read(page));
});

test("text from a page can't become HTML", async () => {
  const hero = { title: HOSTILE, description: HOSTILE, announcement: { label: HOSTILE, href: "/" }, actions: [{ label: HOSTILE, href: "/" }] };
  const settings = { title: HOSTILE, label: HOSTILE, description: HOSTILE, hero };
  const contents = [
    { type: "markdown", text: `## ${HOSTILE}\n\n${HOSTILE}\n\n\`${HOSTILE}\`\n\n[x](/ ${quoted.replaceAll('\\"', "&quot;")})` },
    { type: "markdown", text: `\`\`\`js title="<script>hacked()</script>"\n${HOSTILE}\n\`\`\`\n\n\`\`\`\n${HOSTILE}\n\`\`\`` },
    { type: "callout", title: HOSTILE },
    { type: "tabs", contents: [{ type: "tab", title: HOSTILE }] },
    { type: "cards", contents: [{ type: "card", title: HOSTILE, href: `https://x.example/${HOSTILE}` }] },
    { type: "steps", contents: [{ type: "step", title: HOSTILE }] },
    { type: "button", label: HOSTILE, href: `https://x.example/${HOSTILE}` },
    { type: "example", title: HOSTILE, symbols: [HOSTILE], playground: `https://x.example/${HOSTILE}`, text: "```js\nx\n```" },
  ];
  const code = await build({
    "docs/index.yaml": JSON.stringify({ ...settings, template: "landing", contents }),
    "docs/doc.yaml": JSON.stringify({ ...settings, contents }),
    "docs/plain.yaml": JSON.stringify({ ...settings, template: "page", contents }),
  });
  expect(messages.filter((line) => line.includes(": "))).toEqual([]);
  expect(code).toBe(0);
  for (const page of ["index.html", "doc/index.html", "plain/index.html"]) expectHarmless(await read(page));
});

test.each([
  ["a site link", { "docweave.yaml": "links: [{ label: x, href: 'javascript:x' }]" }],
  ["the header link", { "docweave.yaml": "action: { label: x, href: ' java\tscript:x' }" }],
  ["a social link", { "docweave.yaml": "social: [{ icon: github, href: 'data:text/html,x' }]" }],
  ["the repository", { "docweave.yaml": "repository: 'JAVASCRIPT:x'" }],
  ["the logo", { "docweave.yaml": "logo: 'javascript:x'" }],
  ["a hero link", { "docs/layout.yaml": "defaults: { hero: { actions: [{ label: x, href: 'vbscript:x' }] } }" }],
  ["a block option", { "docs/a.md": '<Button label="x" href="javascript:x" />' }],
  ["a theme colour", { "docweave.yaml": "theme: { colors: { accent: 'red; } body { background: url(//x)' } }" }],
])("an unsafe value in %s stops the build", async (_, files) => {
  expect(await build({ "docs/index.md": "", ...(files as Record<string, string>) })).toBe(1);
});

test("script links and HTML in Markdown are shown as text", async () => {
  expect(await build({ "docs/index.md": "[a](javascript:x) [b](JaVaScRiPt:x) ![c](vbscript:x) <javascript:x>\n\n<div onclick=x>raw</div>" })).toBe(0);
  const page = await read("index.html");
  for (const tag of tagsOf(page)) expect(tag).not.toMatch(/(?:href|src)="\s*(?:javascript|vbscript|data):/i);
  expect(page).toContain("&lt;div onclick=x&gt;raw&lt;/div&gt;");
});
