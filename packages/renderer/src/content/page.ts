import { type RenderedPage, encodePath, markdownFile } from "@docweave/core";
import { type Html, html } from "@docweave/plugin";
import type { RenderContext } from "../drawing/context.js";
import { EMPTY } from "../drawing/html.js";
import { uiIcon } from "../drawing/icons.js";
import { renderBlocks } from "./blocks.js";
import { Outline } from "./outline.js";

/** Draws the content of a page. `renderDocument` puts the site around it. */
export async function renderPage(context: RenderContext): Promise<RenderedPage> {
  const outline = new Outline();
  const styles = new Set<string>();
  const content = await renderBlocks(context.page.contents, context, outline, styles);

  // The title becomes the main heading unless the content brings its own.
  const hasHeading = /<h1[ >]/.test(content.toString());
  return {
    html: html`${hasHeading ? EMPTY : renderTitle(context)}${content}`,
    headings: outline.headings,
    sections: outline.sections,
    styles: [...styles],
  };
}

function renderTitle({ page, root }: RenderContext): Html {
  const { title, description, template, markdown, route } = page;
  // The panel beside a landing page already holds the main heading.
  if (template === "landing") return html`<h2 class="dw-landing-title">${title}</h2>\n`;

  const source = `${root}${encodePath(markdownFile(route))}`;
  const copyLabel = [uiIcon("copy"), uiIcon("check"), "Copy MD"];
  const copy =
    markdown !== undefined &&
    html`<button type="button" class="dw-copy-page" data-copy="page" data-source="${source}">${copyLabel}</button>`;
  const summary = description !== undefined && html`<p class="dw-description">${description}</p>`;
  return html`<div class="dw-heading"><h1>${title}</h1>${copy}${summary}</div>\n`;
}
