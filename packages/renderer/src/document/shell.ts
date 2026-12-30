import { type NavFolder, type NavItem, type NavTab, type Site, type SiteConfig, type SiteLink, type SitePage, pagesIn } from "@docweave/core";
import type { RegionName } from "@docweave/plugin";
import type { RenderedPage } from "../content/page.js";
import { type Environment, renderRegion } from "../drawing/environment.js";
import { escapeHtml } from "../drawing/escape.js";
import { uiIcon } from "../drawing/icons.js";
import { type Output, iconFrom, linkFrom } from "../drawing/output.js";
import { NOT_FOUND_ROUTE } from "./not-found.js";

export interface ShellOptions {
  config: SiteConfig;
  siteName: string;
  site: Site;
  page: SitePage;
  rendered: RenderedPage;
  environment: Environment;
}

/** Wraps a rendered page in the site's header, navigation and table of contents. */
export function renderShell({ config, siteName, site, page, rendered, environment }: ShellOptions): string {
  const { output } = environment;
  const region = (name: Exclude<RegionName, "example-actions">, content = "") => renderRegion(name, content, page, environment, {});
  const resolve = linkFrom("docweave.yaml", output);
  const icon = iconFrom("docweave.yaml", output);
  const pageLink = (target: string) => escapeHtml(output.page(target, undefined, page.file));
  const currentTab = site.tabOf.get(page);

  const logo = config.logo === undefined ? "" : `<img src="${escapeHtml(resolve(config.logo))}" alt="">`;
  const brand = region("brand", `<a class="dw-brand" href="${pageLink("/")}">${logo}${escapeHtml(siteName)}</a>`);
  const tabs = site.tabs
    .map((tab) => {
      const current = tab === currentTab ? ' aria-current="true"' : "";
      return `<a href="${pageLink(pagesIn(tab)[0]!.route)}"${current}>${escapeHtml(tab.label)}</a>`;
    })
    .join("");

  const social = config.social.map(
    (item) =>
      `<a href="${escapeHtml(resolve(item.href))}" aria-label="${escapeHtml(item.label)}">${icon(item.icon.includes(":") ? item.icon : `brand:${item.icon}`)}</a>`,
  );
  if (config.repository !== undefined && !config.social.some((item) => item.href === config.repository)) {
    social.push(`<a href="${escapeHtml(config.repository)}" aria-label="Source code">${icon(repositoryIcon(config.repository))}</a>`);
  }
  const theme = `<button type="button" data-theme-toggle aria-label="Switch between light and dark">${uiIcon("theme")}</button>`;
  const controls = `<div class="dw-social">${social.join("")}${theme}</div>`;
  const search = `<button type="button" class="dw-search-open" data-search-open>${uiIcon("search")}<span>Search</span><kbd>Ctrl K</kbd></button>`;
  const links = config.links.map((item) => renderLink(item, resolve)).join("");
  const footerLinks = links && `<div class="dw-links">${links}</div>`;
  const sidebarTop = region("sidebar-top", search);
  const sidebarBottom = region("sidebar-bottom", controls);
  const nav = (id: string) => (currentTab ? renderNav(currentTab, page, id, output) : "");

  const header = `<header class="dw-header">
${brand}
<nav class="dw-site-tabs" aria-label="Site">${tabs}</nav>
<div class="dw-header-end">${region("header-end", config.action ? renderLink(config.action, resolve, "dw-header-action") : "")}</div>
<details class="dw-menu"><summary aria-label="Menu">${uiIcon("menu")}</summary><div>
${sidebarTop}
<nav class="dw-menu-tabs" aria-label="Site menu">${tabs}</nav>
${page.template === "doc" ? `<nav class="dw-nav-top" aria-label="Page menu">${region("navigation", nav("menu"))}</nav>` : ""}
${footerLinks}${sidebarBottom}
</div></details>
</header>`;
  const pager = page.template === "doc" && currentTab ? renderPager(pagesIn(currentTab), page, pageLink) : "";
  const content = page.route === NOT_FOUND_ROUTE ? region("not-found", rendered.html) : rendered.html;
  const footer = region("footer");
  const main = `<main id="dw-main" tabindex="-1">${region("content-top")}${content}${region("content-bottom", pager)}${footer && `<footer>${footer}</footer>`}</main>`;

  switch (page.template) {
    case "landing":
      return `<div class="dw-site dw-landing">${header}
<section class="dw-hero" aria-label="Introduction">
<div class="dw-hero-text">${region("hero", renderHero(config, siteName, page, output))}</div>
<div class="dw-hero-footer">${footerLinks}${controls}</div>
</section>
${main}</div>`;
    case "doc":
      return `<div class="dw-site dw-doc">${header}
<aside class="dw-sidebar" aria-label="Sidebar">
${sidebarTop}
<nav class="dw-nav-top" aria-label="Pages">${region("navigation", nav("side"))}</nav>
${sidebarBottom}
</aside>
${main}
${region("toc", renderToc(rendered))}</div>`;
    case "page":
      return `<div class="dw-site dw-page">${header}${main}</div>`;
  }
}

function renderLink({ label, href }: SiteLink, resolve: (href: string) => string, className = ""): string {
  return `<a${className && ` class="${className}"`} href="${escapeHtml(resolve(href))}">${escapeHtml(label)}</a>`;
}

function renderHero(config: SiteConfig, siteName: string, { hero }: SitePage, output: Output): string {
  const resolve = linkFrom(hero?.file ?? "layout.yaml", output);
  const description = hero?.description ?? config.description;
  const actions = (hero?.actions ?? []).map((action, index) =>
    renderLink(action, resolve, `dw-button dw-${index === 0 ? "primary" : "secondary"}`),
  );
  return `${hero?.announcement ? renderLink(hero.announcement, resolve, "dw-announcement") : ""}
<h1>${escapeHtml(hero?.title ?? siteName)}</h1>
${description === undefined ? "" : `<p>${escapeHtml(description)}</p>`}
${actions.length === 0 ? "" : `<div class="dw-actions">${actions.join("")}</div>`}`;
}

/** Renders a tab's pages and folders. Neighbouring pages share one list. */
function renderNav(tab: NavTab, current: SitePage, id: string, output: Output): string {
  const folderCount = tab.items.filter((item) => item.type === "folder").length;
  // A few sections stay open. Many act as an accordion, where one is open at a time.
  const isAccordion = folderCount > 4;

  const renderItems = (items: NavItem[], depth: number): string => {
    let html = "";
    items.forEach((item, index) => {
      if (item.type === "folder") {
        html += renderFolder(item.folder, depth);
        return;
      }
      if (items[index - 1]?.type !== "page") html += `<ul class="dw-nav-list" style="--dw-depth:${Math.max(depth - 1, 0)}">`;
      const { page } = item;
      const state = page === current ? ' aria-current="page"' : "";
      html += `<li><a href="${escapeHtml(output.page(page.route, undefined, page.file))}"${state}>${iconFrom(page.file, output)(page.icon)}${escapeHtml(page.label)}</a></li>`;
      if (items[index + 1]?.type !== "page") html += "</ul>";
    });
    return html;
  };

  const renderFolder = (folder: NavFolder, depth: number): string => {
    const isActive = contains(folder, current);
    const isOpen = isActive || (depth === 0 && !isAccordion);
    const group = depth === 0 && isAccordion ? ` name="dw-nav-${id}"` : "";
    const icon = iconFrom(`${folder.path}/layout.yaml`, output)(folder.icon);
    return `<details class="dw-nav-section${isActive ? " dw-active" : ""}"${group}${isOpen ? " open" : ""} style="--dw-depth:${depth - 1}"><summary>${icon}${escapeHtml(folder.title)}${uiIcon("chevron")}</summary>${renderItems(folder.items, depth + 1)}</details>`;
  };

  return renderItems(tab.items, 0);
}

function contains(folder: NavFolder, page: SitePage): boolean {
  return (
    folder.route === page.route ||
    folder.items.some((item) => (item.type === "page" ? item.page === page : contains(item.folder, page)))
  );
}

function renderPager(pages: SitePage[], current: SitePage, pageLink: (route: string) => string): string {
  const index = pages.indexOf(current);
  if (index === -1) return "";
  const link = (target: SitePage | undefined, label: string, className: string) =>
    target ? `<a class="${className}" href="${pageLink(target.route)}"><span>${label}</span>${escapeHtml(target.title)}</a>` : "";
  const content = link(pages[index - 1], "Previous", "dw-previous") + link(pages[index + 1], "Next", "dw-next");
  return content && `<nav class="dw-pager" aria-label="Previous and next">${content}</nav>`;
}

function renderToc({ toc }: RenderedPage): string {
  if (toc.length === 0) return "";
  const hasTopLevel = toc.some(({ level }) => level === 2);
  const items = toc.map(({ id, level, text }) => {
    const nested = hasTopLevel && level === 3 ? ' class="dw-nested"' : "";
    return `<li${nested}><a href="#${encodeURIComponent(id)}" data-heading="${escapeHtml(id)}">${escapeHtml(text)}</a></li>`;
  });
  return `<nav class="dw-toc" aria-label="On this page"><p>${uiIcon("toc")}On this page</p><div class="dw-toc-list"><span class="dw-toc-bar"></span><ul>${items.join("")}</ul></div></nav>`;
}

function repositoryIcon(url: string): string {
  if (/^https?:\/\/(www\.)?github\.com\//i.test(url)) return "brand:github";
  if (/^https?:\/\/(www\.)?gitlab\.com\//i.test(url)) return "brand:gitlab";
  return "git-branch";
}
