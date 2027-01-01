import { type Library, type NavTab, type SiteLink, libraryOf, pagesIn } from "@docweave/core";
import { type Html, html } from "@docweave/plugin";
import type { RenderContext } from "../drawing/context.js";
import { EMPTY } from "../drawing/html.js";
import { drawIcon, uiIcon } from "../drawing/icons.js";
import { linkTo, pageLink } from "../drawing/links.js";

/** Where links and icons of the whole site are written. */
const CONFIG_FILE = "docweave.yaml";

export function renderBrand(context: RenderContext): Html {
  const { name, logo } = context.site.config;
  const image = logo !== undefined && html`<img src="${linkTo(logo, context, CONFIG_FILE)}" alt="">`;
  return html`<a class="dw-brand" href="${pageLink("/", context)}">${image}${name}</a>`;
}

/** Switches between the project and its libraries. It works without JavaScript. */
export function renderLibraryMenu(context: RenderContext): Html {
  const { site, page } = context;
  const listed = site.libraries.filter(({ tabs }) => tabs.length > 0);
  if (!listed.some(({ address }) => address !== "")) return EMPTY;

  const current = libraryOf(site, page);
  const links = listed.map((library) => {
    const { name, description } = library.config;
    const state = library.address === current.address && html` aria-current="true"`;
    const summary = description !== undefined && html`<small>${description}</small>`;
    return html`<li><a href="${pageLink(homeOf(library), context)}"${state}><span>${name}</span>${summary}</a></li>`;
  });
  const label = current.address === "" ? "Libraries" : current.config.name;
  const summary = html`<summary aria-label="${`Library: ${label}`}">${label}${uiIcon("chevron")}</summary>`;
  return html`<details class="dw-libraries">${summary}<ul>${links}</ul></details>`;
}

/** Its index, or its first page if the index is hidden. */
function homeOf({ address, tabs }: Library): string {
  const pages = tabs.flatMap(pagesIn);
  const home = `/${address}`;
  const isHidden = address === "" && !pages.some(({ route }) => route === home);
  return isHidden ? pages[0]!.route : home;
}

export function renderTabs(current: NavTab | undefined, context: RenderContext): Html {
  const links = libraryOf(context.site, context.page).tabs.map((tab) => {
    const state = tab === current && html` aria-current="true"`;
    return html`<a href="${pageLink(pagesIn(tab)[0]!.route, context)}"${state}>${tab.label}</a>`;
  });
  return html`${links}`;
}

/** Social links, the repository, and the light and dark button. */
export function renderControls(context: RenderContext): Html {
  const { social } = context.site.config;
  const repository = libraryOf(context.site, context.page).config.repository ?? context.site.config.repository;

  const links = social.map(({ href, label, icon }) => {
    const svg = drawIcon(icon.includes(":") ? icon : `brand:${icon}`, context, CONFIG_FILE);
    return html`<a href="${linkTo(href, context, CONFIG_FILE)}" aria-label="${label}">${svg}</a>`;
  });
  if (repository !== undefined && !social.some(({ href }) => href === repository)) {
    const svg = drawIcon(repositoryIcon(repository), context, CONFIG_FILE);
    links.push(html`<a href="${repository}" aria-label="Source code">${svg}</a>`);
  }

  const icon = uiIcon("theme");
  const theme = html`<button type="button" data-theme-toggle aria-label="Switch between light and dark">${icon}</button>`;
  return html`<div class="dw-social">${links}${theme}</div>`;
}

export function renderSiteLinks(context: RenderContext): Html {
  const library = libraryOf(context.site, context.page);
  // A library without links of its own shows the project's.
  const { config, configFile } = library.config.links.length > 0 ? library : context.site.libraries[0]!;
  if (config.links.length === 0) return EMPTY;
  return html`<div class="dw-links">${config.links.map((link) => renderLink(link, configFile, context))}</div>`;
}

export function renderLink({ label, href }: SiteLink, fromFile: string, context: RenderContext, className?: string): Html {
  const attribute = className !== undefined && html` class="${className}"`;
  return html`<a${attribute} href="${linkTo(href, context, fromFile)}">${label}</a>`;
}

function repositoryIcon(url: string): string {
  if (/^https?:\/\/(www\.)?github\.com\//i.test(url)) return "brand:github";
  if (/^https?:\/\/(www\.)?gitlab\.com\//i.test(url)) return "brand:gitlab";
  return "git-branch";
}
