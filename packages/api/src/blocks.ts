import { type BlockContext, type BlockDefinition, type Html, type Signature, html } from "@docweave/plugin";

/*
 * What reference pages are made of. They are blocks like any other, so a plugin
 * can replace them. Only Docweave uses them, and it gives them whole symbols as
 * options, which no author could write.
 */

/** A name that links to its own documentation. `href` is missing if that isn't on this site or known. */
export type DrawnSignature = readonly (string | { text: string; href: string })[];

export interface SignatureOptions {
  /** Missing for a member, as the heading above it says what it is. */
  kind?: string;
  signatures: readonly DrawnSignature[];
  deprecated?: string;
}

export interface MemberOptions {
  name: string;
  kind: string;
  anchor: string;
}

export interface ItemOptions {
  name: string;
  href: string;
  isDeprecated: boolean;
}

export interface MentionsOptions {
  pages: readonly { title: string; href: string }[];
}

function block<O>(name: string, render: (options: O, context: BlockContext) => Html, text?: (options: O) => string): BlockDefinition {
  return {
    name,
    render: (context) => render(context.options as unknown as O, context),
    ...(text && { text: (options: unknown) => text(options as O) }),
  };
}

export const textOf = (signature: DrawnSignature | Signature): string =>
  signature.map((part) => (typeof part === "string" ? part : part.text)).join("");

function drawSignature(signature: DrawnSignature, { link }: BlockContext): Html {
  return html`${signature.map((part) => (typeof part === "string" ? part : html`<a href="${link(part.href)}">${part.text}</a>`))}`;
}

export const referenceBlocks: readonly BlockDefinition[] = [
  block<SignatureOptions>(
    "api-signature",
    ({ kind, signatures, deprecated }, context) => {
      const code = signatures.map((signature) => html`<pre tabindex="0"><code>${drawSignature(signature, context)}</code></pre>`);
      const isDeprecated = deprecated !== undefined;
      const label = html`${kind?.replaceAll("-", " ")}${isDeprecated && html`<span>deprecated</span>`}`;
      const caption = (kind !== undefined || isDeprecated) && html`<figcaption>${label}</figcaption>`;
      return html`<figure class="dw-signature">${caption}${code}</figure>`;
    },
    ({ signatures }) => signatures.map(textOf).join(" "),
  ),
  block<{ title: string }>("api-group", ({ title }, { heading, children }) => {
    return html`<section class="dw-api-group"><h2 id="${heading(title, 2)}">${title}</h2>${children}</section>`;
  }),
  block<MemberOptions>("api-member", ({ name, anchor }, { heading, children }) => {
    const id = heading(name, 3, anchor);
    return html`<section class="dw-api-member"><h3 id="${id}"><a href="#${encodeURIComponent(id)}">${name}</a></h3>${children}</section>`;
  }),
  block<{ signatures: readonly DrawnSignature[] }>("api-lines", ({ signatures }, context) => {
    return html`<ul class="dw-api-lines">${signatures.map((signature) => html`<li><code>${drawSignature(signature, context)}</code></li>`)}</ul>`;
  }),
  block<{ title: string }>("api-list", ({ title }, { heading, children }) => {
    return html`<section class="dw-api-group"><h2 id="${heading(title, 2)}">${title}</h2><dl class="dw-api-list">${children}</dl></section>`;
  }),
  block<ItemOptions>(
    "api-item",
    ({ name, href, isDeprecated }, { link, children }) => {
      const label = html`<a href="${link(href)}"><code>${name}</code></a>${isDeprecated && html`<span>deprecated</span>`}`;
      return html`<div><dt>${label}</dt><dd>${children}</dd></div>`;
    },
    ({ name }) => name,
  ),
  block<MentionsOptions>("api-mentions", ({ pages }, { heading, link }) => {
    const title = "Used in";
    return html`<section class="dw-api-group"><h2 id="${heading(title, 2)}">${title}</h2><ul>${pages.map(({ title: name, href }) => html`<li><a href="${link(href)}">${name}</a></li>`)}</ul></section>`;
  }),
];
