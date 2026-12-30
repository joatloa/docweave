import { type Html, html } from "@docweave/plugin";
import type { RenderContext } from "../drawing/context.js";
import { pageLink } from "../drawing/links.js";

/** Draws the text of the "not found" page. The browser may exchange the message for another one. */
export function renderNotFound(context: RenderContext): Html {
  return html`<div class="dw-not-found">
<p class="dw-not-found-code" aria-hidden="true">404</p>
<h1>This page can't be found</h1>
<p data-not-found-message>It may have moved, or the address has a typing mistake.</p>
<div class="dw-actions">
<a class="dw-button dw-primary" href="${pageLink("/", context)}">Go back home</a>
<button type="button" class="dw-button dw-secondary" data-search-open>Search the docs</button>
</div>
</div>`;
}
