import { defineBlock, definePlugin, html } from "docweave/plugin";

/** What to write in each area of the map: names, and what a reader sees there. */
const maps = {
  regions: {
    above: ["head", "Not visible: metadata and scripts"],
    brand: ["brand", "Logo and name"],
    tabs: [undefined, "Tabs"],
    end: ["header-end", "Action link"],
    top: ["sidebar-top", "Search"],
    navigation: ["navigation", "List of pages"],
    bottom: ["sidebar-bottom", "Social links, light and dark"],
    before: ["content-top", "Empty"],
    content: [undefined, "The page you wrote"],
    after: ["content-bottom", "Previous and next"],
    footer: ["footer", "Empty"],
    toc: ["toc", "On this page"],
  },
  settings: {
    above: ["favicon, name", "The browser's tab"],
    brand: ["logo, name", "Leads to the homepage"],
    tabs: [undefined, "Tabs"],
    end: ["action", "Highlighted link"],
    top: [undefined, "Search"],
    navigation: [undefined, "List of pages"],
    bottom: ["social, repository", "Icons that link"],
    content: ["theme, stylesheet", "The look of the whole site"],
    after: ["edit", "Edit this page"],
    toc: [undefined, "On this page"],
  },
};

/** A drawing of a page that shows where things are. It needs no browser code. */
const pageMap = defineBlock({
  name: "page-map",
  options: {
    title: { kind: "text", required: true },
    show: { kind: "text", values: Object.keys(maps), required: true },
  },
  children: [],
  text: ({ title }) => title,
  render: ({ options: { title, show } }) => {
    const area = (name) => {
      const [names, note] = maps[show][name] ?? [];
      if (note === undefined) return undefined;
      const codes = names?.split(", ").map((text) => html`<code>${text}</code> `);
      return html`<div class="page-map-${name}${codes ? " page-map-named" : ""}">${codes}<span>${note}</span></div>`;
    };
    return html`
<figure class="page-map">
  <div class="page-map-scroll" tabindex="0" role="group" aria-label="${title}">
    ${area("above")}
    <div class="page-map-page">
      <div class="page-map-header">${["brand", "tabs", "end"].map(area)}</div>
      <div class="page-map-sidebar">${["top", "navigation", "bottom"].map(area)}</div>
      <div class="page-map-main">${["before", "content", "after", "footer"].map(area)}</div>
      <div class="page-map-aside">${area("toc")}</div>
    </div>
  </div>
  <figcaption>${title}</figcaption>
</figure>`;
  },
  styles: new URL("./page-map.css", import.meta.url),
});

export default definePlugin({
  name: "page-map",
  api: 1,
  setup: () => ({ blocks: [pageMap] }),
});
