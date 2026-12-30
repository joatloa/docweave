/**
 * All of Docweave's HTML is written with `html`, which escapes every value for
 * text and for quoted attributes. That is not enough everywhere:
 *
 * - Attributes must be quoted.
 * - A URL needs a safe scheme as well. Settings and options are checked when
 *   they are read, and links in Markdown by markdown-it.
 * - CSS and scripts are never built with `html`.
 *
 * `raw` is only for HTML that was made safe elsewhere: by markdown-it, by the
 * highlighter, from the bundled icons, or written here. `test/boundaries.test.ts`
 * lists the files that use it.
 */
import { type Html, raw } from "@docweave/plugin";

export const EMPTY = raw("");

export function isEmpty(content: Html): boolean {
  return content.toString() === "";
}

export function joinLines(parts: readonly Html[]): Html {
  return raw(parts.join("\n"));
}

/**
 * HTML that is drawn when it is placed in other HTML, and only once. A block
 * can then unpack `children` first and still have its own heading come before
 * the headings inside.
 */
export function lazy(draw: () => Html): Html {
  let drawn: string | undefined;
  return Object.assign(Object.create(EMPTY), { toString: () => (drawn ??= draw().toString()) });
}
