import { type BlockContext, type BlockDefinition, type Example, type Html, defineBlock, html } from "@docweave/plugin";
import { parseExample } from "@docweave/core";

const text = { kind: "text" } as const;
const requiredText = { kind: "text", required: true } as const;
const icon = { kind: "icon" } as const;

/** What only the example block needs, beyond the public contract. */
export interface ExampleContext extends BlockContext {
  /** The Markdown directly inside the block. */
  source: string;
  renderMarkdown(source: string): Html;
  renderCode(code: string, language: string, title?: string): Html;
  exampleActions(example: Example, content: Html): Html;
}

const CALLOUT_ICONS = { info: "info", warning: "triangle-alert", danger: "circle-alert", success: "circle-check" } as const;

/** The blocks every site has. They use the same contract as blocks from plugins. */
export const builtInBlocks: readonly BlockDefinition[] = [
  defineBlock({
    name: "callout",
    options: { type: { kind: "text", values: ["info", "warning", "danger", "success"] }, title: text },
    text: ({ title }) => title,
    render: ({ options: { type = "info", title }, icon, children }) =>
      html`<aside class="dw-callout dw-${type}">${icon(CALLOUT_ICONS[type])}<div>${title !== undefined && html`<p class="dw-callout-title">${title}</p>`}${children}</div></aside>`,
  }),
  defineBlock({
    name: "tabs",
    children: ["tab"],
    render({ childBlocks, icon, uniqueId }) {
      const id = uniqueId();
      const tabs = childBlocks.map(({ options }, index) => {
        const name = options.icon as string | undefined;
        return html`<button type="button" role="tab" id="${id}-${index}" aria-controls="${id}-${index}-panel" aria-selected="${String(index === 0)}" tabindex="${index === 0 ? 0 : -1}">${name !== undefined && icon(name)}${options.title as string}</button>`;
      });
      const panels = childBlocks.map(
        ({ children }, index) =>
          html`<div role="tabpanel" id="${id}-${index}-panel" aria-labelledby="${id}-${index}"${index > 0 && html` hidden`}>${children}</div>`,
      );
      return html`<div class="dw-tabs"><div role="tablist">${tabs}</div>${panels}</div>`;
    },
  }),
  defineBlock({
    name: "tab",
    parent: "tabs",
    options: { title: requiredText, icon },
    text: ({ title }) => title,
    render: ({ children }) => children,
  }),
  defineBlock({
    name: "cards",
    children: ["card"],
    render: ({ children }) => html`<div class="dw-cards">${children}</div>`,
  }),
  defineBlock({
    name: "card",
    parent: "cards",
    options: { title: requiredText, icon, href: { kind: "url" } },
    text: ({ title }) => title,
    render: ({ options: { title, icon: name, href }, icon, link, children }) =>
      html`<div class="dw-card">${name !== undefined && icon(name)}<p class="dw-card-title">${href === undefined ? title : html`<a href="${link(href)}">${title}</a>`}</p>${children}</div>`,
  }),
  defineBlock({
    name: "steps",
    children: ["step"],
    render: ({ children }) => html`<div class="dw-steps">${children}</div>`,
  }),
  defineBlock({
    name: "step",
    parent: "steps",
    options: { title: requiredText },
    render: ({ options: { title }, heading, children }) =>
      html`<section class="dw-step"><h3 id="${heading(title, 3)}">${title}</h3>${children}</section>`,
  }),
  defineBlock({
    name: "button",
    children: [],
    options: { label: requiredText, href: { kind: "url", required: true }, variant: { kind: "text", values: ["primary", "secondary"] } },
    render: ({ options: { label, href, variant = "primary" }, link }) =>
      html`<a class="dw-button dw-${variant}" href="${link(href)}">${label}</a>`,
  }),
  defineBlock({
    name: "example",
    children: ["markdown"],
    options: { title: text, symbols: { kind: "list" }, playground: { kind: "url" } },
    text: ({ title, symbols }) => [title, ...(symbols ?? [])].join(" "),
    render(context) {
      const { options, link, icon, source, renderMarkdown, renderCode, exampleActions } = context as unknown as ExampleContext;
      const { title, symbols = [], playground } = options as { title?: string; symbols?: string[]; playground?: string };
      const { example: parsed, description } = parseExample(source);
      const example: Example = { ...parsed, symbols, ...(title !== undefined && { title }), ...(playground !== undefined && { playground }) };

      const actions = exampleActions(
        example,
        html`${playground !== undefined && html`<a href="${link(playground)}">Open playground${icon("arrow-up-right")}</a>`}`,
      );
      const hasHeader = title !== undefined || actions.toString() !== "";
      return html`<section class="dw-example">
${hasHeader && html`<header><p>${title}</p><div>${actions}</div></header>`}
${description !== "" && html`<div class="dw-example-text">${renderMarkdown(description)}</div>`}
${example.files.map((file) => renderCode(file.code, file.language, file.name))}
${example.output !== undefined && html`<div class="dw-example-output"><p>Output</p>${renderCode(example.output, "text")}</div>`}
${symbols.length > 0 && html`<p class="dw-example-symbols">Uses ${symbols.map((symbol) => html`<code>${symbol}</code> `)}</p>`}
</section>`;
    },
  }),
];
