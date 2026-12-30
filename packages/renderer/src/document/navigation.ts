import { type Heading, type NavFolder, type NavItem, type NavTab, type Page, layoutFileOf } from "@docweave/core";
import { type Html, html } from "@docweave/plugin";
import type { RenderContext } from "../drawing/context.js";
import { EMPTY } from "../drawing/html.js";
import { drawIcon, uiIcon } from "../drawing/icons.js";
import { pageLink } from "../drawing/links.js";

// ----- Sidebar

/** Renders a tab's pages and folders. `id` tells the sidebar and the menu apart, as both are on the page. */
export function renderNavigation(tab: NavTab, id: string, context: RenderContext): Html {
  const current = context.page;
  const folderCount = tab.items.filter((item) => item.kind === "folder").length;
  // A few sections stay open. Many act as an accordion, where one is open at a time.
  const isAccordion = folderCount > 4;

  function renderItems(items: NavItem[], depth: number): Html {
    const parts: Html[] = [];
    // Neighbouring pages share one list.
    let list: Html[] = [];
    const endList = () => {
      if (list.length === 0) return;
      parts.push(html`<ul class="dw-nav-list" style="--dw-depth:${Math.max(depth - 1, 0)}">${list}</ul>`);
      list = [];
    };

    for (const item of items) {
      if (item.kind === "page") {
        list.push(renderPageLink(item.page));
      } else {
        endList();
        parts.push(renderFolder(item.folder, depth));
      }
    }
    endList();
    return html`${parts}`;
  }

  function renderPageLink(page: Page): Html {
    const state = page === current && html` aria-current="page"`;
    const href = pageLink(page.route, context, undefined, page.file);
    return html`<li><a href="${href}"${state}>${drawIcon(page.icon, context, page.file)}${page.label}</a></li>`;
  }

  function renderFolder(folder: NavFolder, depth: number): Html {
    const isActive = contains(folder, current);
    const isOpen = isActive || (depth === 0 && !isAccordion);
    // Browsers keep one of the sections with the same name open.
    const group = depth === 0 && isAccordion && html` name="dw-nav-${id}"`;
    const className = `dw-nav-section${isActive ? " dw-active" : ""}`;
    const attributes = html`class="${className}"${group}${isOpen && " open"} style="--dw-depth:${depth - 1}"`;

    const icon = drawIcon(folder.icon, context, layoutFileOf(folder.path));
    const summary = html`<summary>${icon}${folder.title}${uiIcon("chevron")}</summary>`;
    return html`<details ${attributes}>${summary}${renderItems(folder.items, depth + 1)}</details>`;
  }

  return renderItems(tab.items, 0);
}

function contains(folder: NavFolder, page: Page): boolean {
  if (folder.route === page.route) return true;
  return folder.items.some((item) => (item.kind === "page" ? item.page === page : contains(item.folder, page)));
}

// ----- Around the content

/** Links to the pages before and after this one. */
export function renderPager(pages: Page[], context: RenderContext): Html {
  const index = pages.indexOf(context.page);
  const previous = pages[index - 1];
  const next = pages[index + 1];
  if (index === -1 || (!previous && !next)) return EMPTY;

  const link = (page: Page, label: string, className: string) =>
    html`<a class="${className}" href="${pageLink(page.route, context)}"><span>${label}</span>${page.title}</a>`;
  const links = [previous && link(previous, "Previous", "dw-previous"), next && link(next, "Next", "dw-next")];
  return html`<nav class="dw-pager" aria-label="Previous and next">${links}</nav>`;
}

/** "On this page". */
export function renderToc(headings: Heading[]): Html {
  if (headings.length === 0) return EMPTY;
  const hasTopLevel = headings.some(({ level }) => level === 2);

  const items = headings.map(({ id, level, text }) => {
    const nested = hasTopLevel && level === 3 && html` class="dw-nested"`;
    return html`<li${nested}><a href="#${encodeURIComponent(id)}" data-heading="${id}">${text}</a></li>`;
  });
  const title = html`<p>${uiIcon("toc")}On this page</p>`;
  const list = html`<div class="dw-toc-list"><span class="dw-toc-bar"></span><ul>${items}</ul></div>`;
  return html`<nav class="dw-toc" aria-label="On this page">${title}${list}</nav>`;
}
