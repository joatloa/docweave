import { NOT_FOUND_ROUTE, type RenderedPage, libraryOf, pagesIn } from "@docweave/core";
import { type Html, html } from "@docweave/plugin";
import type { RenderContext } from "../drawing/context.js";
import { EMPTY, isEmpty } from "../drawing/html.js";
import { uiIcon } from "../drawing/icons.js";
import { renderRegion } from "../drawing/regions.js";
import { renderBrand, renderControls, renderLibraryMenu, renderLink, renderSiteLinks, renderTabs } from "./header.js";
import { renderEditLink, renderNavigation, renderPager, renderToc } from "./navigation.js";
import { renderNotFound } from "./not-found.js";

/** Puts the site around a page: its header, navigation and table of contents. */
export function renderShell(context: RenderContext, rendered: RenderedPage): Html {
  const { site, page } = context;
  const { config } = site;
  const tab = site.tabOf.get(page);

  // ----- Parts that are used more than once
  const brand = renderRegion("brand", context, renderBrand(context));
  const libraries = renderLibraryMenu(context);
  const tabs = renderTabs(tab, context);
  const controls = renderControls(context);
  const siteLinks = renderSiteLinks(context);
  const searchLabel = html`${uiIcon("search")}<span>Search</span><kbd>Ctrl K</kbd>`;
  const searchButton = html`<button type="button" class="dw-search-open" data-search-open>${searchLabel}</button>`;
  const sidebarTop = renderRegion("sidebar-top", context, searchButton);
  const sidebarBottom = renderRegion("sidebar-bottom", context, controls);
  const navigation = (id: string) =>
    renderRegion("navigation", context, tab ? renderNavigation(tab, id, context) : EMPTY);

  // ----- Header, with a menu for small screens
  const action = config.action ? renderLink(config.action, "docweave.yaml", context, "dw-header-action") : EMPTY;
  const header = html`<header class="dw-header">
${isEmpty(libraries) ? brand : html`<div class="dw-brand-area">${brand}${libraries}</div>`}
<nav class="dw-site-tabs" aria-label="Site">${tabs}</nav>
<div class="dw-header-end">${renderRegion("header-end", context, action)}</div>
<details class="dw-menu"><summary aria-label="Menu">${uiIcon("menu")}</summary><div>
${sidebarTop}
<nav class="dw-menu-tabs" aria-label="Site menu">${tabs}</nav>
${page.template === "doc" && html`<nav class="dw-nav-top" aria-label="Page menu">${navigation("menu")}</nav>`}
${siteLinks}${sidebarBottom}
</div></details>
</header>`;

  // ----- Content
  const pager = page.template === "doc" && tab ? renderPager(pagesIn(tab), context) : EMPTY;
  const end = page.template === "doc" ? html`${renderEditLink(context)}${pager}` : pager;
  const isNotFound = page.route === NOT_FOUND_ROUTE;
  const content = isNotFound ? renderRegion("not-found", context, renderNotFound(context)) : rendered.html;
  const footer = renderRegion("footer", context);
  const parts = [
    renderRegion("content-top", context),
    content,
    renderRegion("content-bottom", context, end),
    !isEmpty(footer) && html`<footer>${footer}</footer>`,
  ];
  const main = html`<main id="dw-main" tabindex="-1">${parts}</main>`;

  // ----- Layout
  switch (page.template) {
    case "landing":
      return html`<div class="dw-site dw-landing">${header}
<section class="dw-hero" aria-label="Introduction">
<div class="dw-hero-text">${renderRegion("hero", context, renderHero(context))}</div>
<div class="dw-hero-footer">${siteLinks}${controls}</div>
</section>
${main}</div>`;
    case "doc":
      return html`<div class="dw-site dw-doc">${header}
<aside class="dw-sidebar" aria-label="Sidebar">
${sidebarTop}
<nav class="dw-nav-top" aria-label="Pages">${navigation("side")}</nav>
${sidebarBottom}
</aside>
${main}
${renderRegion("toc", context, renderToc(rendered.headings))}</div>`;
    case "page":
      return html`<div class="dw-site dw-page">${header}${main}</div>`;
  }
}

/** The introduction panel. The site's name and description fill what the author leaves out. */
function renderHero(context: RenderContext): Html {
  const { config } = libraryOf(context.site, context.page);
  const { title = config.name, description = config.description, announcement, actions = [], file = "layout.yaml" } =
    context.page.hero ?? {};

  const buttons = actions.map((action, index) =>
    renderLink(action, file, context, `dw-button dw-${index === 0 ? "primary" : "secondary"}`),
  );
  return html`${announcement && renderLink(announcement, file, context, "dw-announcement")}
<h1>${title}</h1>
${description !== undefined && html`<p>${description}</p>`}
${buttons.length > 0 && html`<div class="dw-actions">${buttons}</div>`}`;
}
