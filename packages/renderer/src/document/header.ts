import { type NavTab, type SiteLink, pagesIn } from "@docweave/core";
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

export function renderTabs(current: NavTab | undefined, context: RenderContext): Html {
  const links = context.site.tabs.map((tab) => {
    const state = tab === current && html` aria-current="true"`;
    return html`<a href="${pageLink(pagesIn(tab)[0]!.route, context)}"${state}>${tab.label}</a>`;
  });
  return html`${links}`;
}

/** Social links, the repository, and the light and dark button. */
export function renderControls(context: RenderContext): Html {
  const { social, repository } = context.site.config;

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
  const { links } = context.site.config;
  if (links.length === 0) return EMPTY;
  return html`<div class="dw-links">${links.map((link) => renderLink(link, CONFIG_FILE, context))}</div>`;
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
