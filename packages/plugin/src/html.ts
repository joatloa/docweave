// A global symbol, so values from two installed copies of this package still work together.
const BRAND = Symbol.for("docweave.html");

/** HTML that is safe to put in a page. Create it with `html` or, for trusted text, `raw`. */
export interface Html {
  readonly [BRAND]: true;
  toString(): string;
}

/** Anything that can go inside an `html` template. Empty values add nothing. */
export type HtmlValue = Html | string | number | boolean | null | undefined | readonly HtmlValue[];

/** Builds HTML. Every value is escaped, unless it is already `Html`. */
export function html(strings: TemplateStringsArray, ...values: HtmlValue[]): Html {
  return raw(strings.reduce((result, part, index) => result + toHtml(values[index - 1]) + part));
}

/** Marks text as HTML without escaping it. Never pass text that an outsider can control. */
export function raw(text: string): Html {
  return { [BRAND]: true, toString: () => text };
}

export function isHtml(value: unknown): value is Html {
  return typeof value === "object" && value !== null && BRAND in value;
}

function toHtml(value: HtmlValue): string {
  if (value === null || value === undefined || typeof value === "boolean") return "";
  if (Array.isArray(value)) return value.map(toHtml).join("");
  if (isHtml(value)) return value.toString();
  return String(value).replace(/[&<>"']/g, (character) => ENTITIES[character]!);
}

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
