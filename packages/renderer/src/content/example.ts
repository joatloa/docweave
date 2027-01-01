import { omitUndefined } from "@docweave/core";
import { type BlockContext, type Example, type Html, defineBlock, html } from "@docweave/plugin";
import { isEmpty } from "../drawing/html.js";
import { parseFenceInfo } from "./markdown.js";

const options = {
  title: { kind: "text" },
  symbols: { kind: "list" },
  playground: { kind: "url" },
} as const;

/** What only the example block needs, beyond the public contract. */
export interface ExampleContext extends BlockContext<typeof options> {
  /** The Markdown directly inside the block. */
  source: string;
  renderMarkdown(source: string): Html;
  renderCode(code: string, language: string, title?: string): Html;
  /** Missing if the site has no API reference. */
  symbolLink: ((name: string) => string) | undefined;
  exampleActions(example: Example, content: Html): Html;
}

export const exampleBlock = defineBlock({
  name: "example",
  children: ["markdown"],
  options,
  text: ({ title, symbols }) => [title, ...(symbols ?? [])].join(" "),
  render: (context) => renderExample(context as ExampleContext),
});

function renderExample({ options, source, link, icon, renderMarkdown, renderCode, symbolLink, exampleActions }: ExampleContext): Html {
  const { title, symbols = [], playground } = options;
  const { files, output, description } = parseExample(source);
  const example: Example = omitUndefined({ files, output, symbols, title, playground });

  const openPlayground =
    playground !== undefined && html`<a href="${link(playground)}">Open playground${icon("arrow-up-right")}</a>`;
  const actions = exampleActions(example, html`${openPlayground}`);
  const symbolList = symbols.map((symbol) => {
    const name = html`<code>${symbol}</code>`;
    return symbolLink ? html`<a href="${symbolLink(symbol)}">${name}</a> ` : html`${name} `;
  });
  const hasHeader = title !== undefined || !isEmpty(actions);

  return html`<section class="dw-example">
${hasHeader && html`<header><p>${title}</p><div>${actions}</div></header>`}
${description !== "" && html`<div class="dw-example-text">${renderMarkdown(description)}</div>`}
${files.map((file) => renderCode(file.code, file.language, file.name))}
${output !== undefined && html`<div class="dw-example-output"><p>Output</p>${renderCode(output, "text")}</div>`}
${symbols.length > 0 && html`<p class="dw-example-symbols">Uses ${symbolList}</p>`}
</section>`;
}

// ----- Reading

const FENCE = /^([ \t]*)(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)(?:^[ \t]*\2[`~]*[ \t]*$|$(?![\s\S]))\n?/gm;

/**
 * Reads the Markdown inside an example. Code blocks are its files, a block
 * marked `output` is what it prints, and the rest describes it. The result
 * says nothing about how, or whether, the code can run.
 */
function parseExample(source: string): Pick<Example, "files" | "output"> & { description: string } {
  const files: { language: string; code: string; name?: string }[] = [];
  let output: string | undefined;

  const description = source.replace(FENCE, (_, indent: string, _fence: string, info: string, body: string) => {
    const code = body.replaceAll(new RegExp(`^${indent}`, "gm"), "").replace(/\n$/, "");
    const { language, title } = parseFenceInfo(info);
    if (language === "output") output = code;
    else files.push(omitUndefined({ language, code, name: title }));
    return "";
  });

  return { files, output, description: description.trim() };
}
