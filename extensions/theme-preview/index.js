import { defineBlock, definePlugin, html } from "docweave/plugin";

/** Shows the theme's colours. In the browser, readers can also try other values. */
const themePreview = defineBlock({
  name: "theme-preview",
  options: { colors: { kind: "list", required: true }, title: { kind: "text" } },
  children: [],
  validate: ({ colors }) => (colors.length > 12 ? "theme-preview shows at most 12 colours" : undefined),
  text: ({ title, colors }) => [title, ...colors].join(" "),
  render: ({ options: { title, colors } }) => html`
<div class="theme-preview">
  ${title !== undefined && html`<p class="theme-preview-title">${title}</p>`}
  <ul>
    ${colors.map((color) => html`<li><span style="background: var(--dw-color-${color})"></span>${color}</li>`)}
  </ul>
</div>`,
  styles: new URL("./theme-preview.css", import.meta.url),
  client: new URL("./theme-preview.client.js", import.meta.url),
});

export default definePlugin({
  name: "theme-preview",
  api: 1,
  setup: () => ({ blocks: [themePreview] }),
});
