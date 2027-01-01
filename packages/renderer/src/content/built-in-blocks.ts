import { type BlockDefinition, defineBlock, html } from "@docweave/plugin";
import { exampleBlock } from "./example.js";
import { terminalBlock } from "./terminal.js";

const text = { kind: "text" } as const;
const requiredText = { kind: "text", required: true } as const;
const icon = { kind: "icon" } as const;

const CALLOUT_ICONS = { info: "info", warning: "triangle-alert", danger: "circle-alert", success: "circle-check" } as const;

/** The components every site has. They use the same contract as those from plugins. */
export const builtInBlocks: readonly BlockDefinition[] = [
  // ----- Callouts
  defineBlock({
    name: "callout",
    options: {
      type: { kind: "text", values: ["info", "warning", "danger", "success"] },
      title: text,
    },
    text: ({ title }) => title,
    render({ options: { type = "info", title }, icon, children }) {
      const heading = title !== undefined && html`<p class="dw-callout-title">${title}</p>`;
      return html`<aside class="dw-callout dw-${type}">${icon(CALLOUT_ICONS[type])}<div>${heading}${children}</div></aside>`;
    },
  }),
  // ----- Tabs
  defineBlock({
    name: "tabs",
    children: ["tab"],
    render({ childBlocks, icon, uniqueId }) {
      const id = uniqueId();
      const tabs = childBlocks.map(({ options }, index) => {
        const { title, icon: name } = options as { title: string; icon?: string };
        const isFirst = index === 0;
        const ids = html`id="${id}-${index}" aria-controls="${id}-${index}-panel"`;
        const state = html`aria-selected="${String(isFirst)}" tabindex="${isFirst ? 0 : -1}"`;
        return html`<button type="button" role="tab" ${ids} ${state}>${name !== undefined && icon(name)}${title}</button>`;
      });
      const panels = childBlocks.map(({ children }, index) => {
        const ids = html`id="${id}-${index}-panel" aria-labelledby="${id}-${index}"`;
        return html`<div role="tabpanel" ${ids}${index > 0 && " hidden"}>${children}</div>`;
      });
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
  // ----- Cards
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
    render({ options: { title, icon: name, href }, icon, link, children }) {
      const picture = name !== undefined && icon(name);
      const label = href === undefined ? title : html`<a href="${link(href)}">${title}</a>`;
      return html`<div class="dw-card">${picture}<p class="dw-card-title">${label}</p>${children}</div>`;
    },
  }),
  // ----- Steps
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
  // ----- Buttons
  defineBlock({
    name: "button",
    children: [],
    options: {
      label: requiredText,
      href: { kind: "url", required: true },
      variant: { kind: "text", values: ["primary", "secondary"] },
    },
    render: ({ options: { label, href, variant = "primary" }, link }) =>
      html`<a class="dw-button dw-${variant}" href="${link(href)}">${label}</a>`,
  }),
  // ----- Questions and details that few readers need
  defineBlock({
    name: "accordion",
    children: ["accordion-item"],
    render: ({ children }) => html`<div class="dw-accordion">${children}</div>`,
  }),
  defineBlock({
    name: "accordion-item",
    parent: "accordion",
    options: { title: requiredText, open: { kind: "boolean" } },
    text: ({ title }) => title,
    render: ({ options: { title, open }, icon, children }) =>
      html`<details${open && " open"}><summary>${title}${icon("chevron-down")}</summary><div>${children}</div></details>`,
  }),
  // ----- Parts of a homepage
  defineBlock({
    name: "stats",
    children: ["stat"],
    render: ({ children }) => html`<dl class="dw-stats">${children}</dl>`,
  }),
  defineBlock({
    name: "stat",
    parent: "stats",
    children: [],
    options: { value: requiredText, label: requiredText },
    text: ({ value, label }) => `${value} ${label}`,
    render: ({ options: { value, label } }) => html`<div><dt>${label}</dt><dd>${value}</dd></div>`,
  }),
  defineBlock({
    name: "logos",
    children: ["logo"],
    render: ({ children }) => html`<ul class="dw-logos">${children}</ul>`,
  }),
  defineBlock({
    name: "logo",
    parent: "logos",
    children: [],
    options: { name: requiredText, icon, image: { kind: "url" }, href: { kind: "url" } },
    validate: ({ icon, image }) => (icon !== undefined && image !== undefined ? '"logo" can have an "icon" or an "image", but not both' : undefined),
    text: ({ name }) => name,
    render({ options: { name, icon: iconName, image, href }, icon, link }) {
      // An image usually has the name in it. An icon doesn't.
      const picture = image === undefined ? html`${iconName !== undefined && icon(iconName)}<span>${name}</span>` : html`<img src="${link(image)}" alt="${name}">`;
      return html`<li>${href === undefined ? picture : html`<a href="${link(href)}">${picture}</a>`}</li>`;
    },
  }),
  defineBlock({
    name: "announcement",
    children: [],
    options: { label: requiredText, href: { kind: "url", required: true } },
    text: ({ label }) => label,
    render: ({ options: { label, href }, link }) => html`<a class="dw-announcement" href="${link(href)}">${label}</a>`,
  }),
  // ----- Code and its results
  terminalBlock,
  exampleBlock,
];
