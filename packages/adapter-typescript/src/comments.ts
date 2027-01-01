import type { ApiSymbol } from "docweave/plugin";

/** What a `/** ... *\/` comment says. */
export interface Comment {
  text: string;
  tags: { name: string; text: string }[];
}

/** Reads the source of a comment. Tags inside code blocks are part of the code. */
export function parseComment(source: string): Comment {
  const lines = source
    .replace(/^\/\*\*+/, "")
    .replace(/\*+\/$/, "")
    .split(/\r?\n/)
    .map((line, index) => (index === 0 ? line.trim() : line.replace(/^\s*\* ?/, "").trimEnd()));

  const comment: Comment = { text: "", tags: [] };
  let target: { text: string } = comment;
  let isCode = false;
  for (const line of lines) {
    const tag = isCode ? null : /^\s*@([a-zA-Z]+)\b[ \t]*(.*)$/.exec(line);
    if (/^\s*(```|~~~)/.test(line)) isCode = !isCode;
    if (tag) {
      target = { name: tag[1]!, text: tag[2]! } as Comment["tags"][number];
      comment.tags.push(target as Comment["tags"][number]);
    } else {
      target.text += `${target.text === "" ? "" : "\n"}${line}`;
    }
  }
  for (const item of comment.tags) {
    item.text = item.text.trim();
    // Sections after the last parameter are about the whole symbol.
    const heading = /^(param|arg|typeParam|template|returns?)$/.test(item.name) ? item.text.search(/\n\s*\n#{1,6} /) : -1;
    if (heading === -1) continue;
    comment.text = `${comment.text.trim()}\n\n${item.text.slice(heading).trim()}`;
    item.text = item.text.slice(0, heading);
  }
  comment.text = comment.text.trim();
  return comment;
}

/** Finds the symbol that a comment names, and returns its ID. */
export type FindSymbol = (name: string) => string | undefined;

/** Turns a comment into what Docweave shows. Tags that are read together become a section each. */
export function describe({ text, tags }: Comment, find: FindSymbol): Pick<ApiSymbol, "docs" | "deprecated" | "visibility"> {
  const textOf = (...names: string[]) => tags.filter(({ name }) => names.includes(name)).map((tag) => tag.text);
  const list = (title: string, items: string[]) => (items.length === 0 ? [] : [`# ${title}`, items.join("\n")]);
  const named = (value: string) => {
    // A type in braces repeats the signature. A dash between name and text is only punctuation.
    const [, name = "", rest = ""] = /^(?:\{[^}]*\}\s*)?(\[[^\]]*\]|[^\s-]\S*)\s*(?:-\s+)?([\s\S]*)$/.exec(value) ?? [];
    return `- \`${name.replace(/^\[|(=.*)?\]$/g, "")}\`${rest === "" ? "" : ` – ${indent(rest)}`}`;
  };
  const plain = (value: string) => value.replace(/^\{[^}]*\}\s*/, "").replace(/^-\s+/, "");

  const parts = [
    text,
    ...textOf("remarks"),
    ...list("Type parameters", textOf("typeParam", "template").map(named)),
    ...list("Parameters", textOf("param", "arg").map(named)),
    ...list("Returns", textOf("returns", "return").map(plain).filter(Boolean)),
    ...list("Throws", textOf("throws", "exception").map((value) => `- ${indent(plain(value))}`)),
    ...list("Default", textOf("default", "defaultValue").map((value) => (/[`\n]/.test(value) ? value : `\`${value}\``))),
    ...textOf("example").flatMap((value) => ["# Example", asExample(value)]),
    ...list("See also", textOf("see").map((value) => `- ${indent(value)}`)),
  ];
  const docs = linkNames(parts.filter((part) => part !== "").join("\n\n"), find);
  const deprecated = textOf("deprecated")[0];
  const has = (...names: string[]) => tags.some(({ name }) => names.includes(name));
  return {
    ...(docs !== "" && { docs }),
    ...(deprecated !== undefined && { deprecated: linkNames(deprecated, find) }),
    ...(has("hidden", "ignore", "private") ? { visibility: "private" as const } : has("internal") && { visibility: "internal" as const }),
  };
}

function indent(text: string): string {
  return text.replaceAll("\n", "\n  ");
}

/** An example can be plain code, with a caption or not. */
function asExample(text: string): string {
  const [, caption = "", body = text] = /^<caption>([\s\S]*?)<\/caption>\s*([\s\S]*)$/.exec(text) ?? [];
  const code = /```|~~~/.test(body) ? body : `\`\`\`ts\n${body}\n\`\`\``;
  return caption === "" ? code : `${caption}\n\n${code}`;
}

/** Writes `{@link Name}` as a Markdown link, or as code if it isn't a documented name. Code stays as it is. */
function linkNames(text: string, find: FindSymbol): string {
  return text.replace(/((`{3,}|~{3,})[\s\S]*?\2[`~]*|`[^`\n]*`)|\{@link(code|plain)?\s+([^}]+)\}/g, (_, code, _fence, style, content) => {
    if (code !== undefined) return code;
    const [, target = "", label] = /^(\S+?)(?:\s*\|\s*|\s+)?(?:(?<=[\s|])([\s\S]+))?$/.exec(content.trim()) ?? [];
    const shown = (label ?? target).trim();
    if (/^https?:/.test(target)) return `[${shown}](${target})`;
    const id = find(target);
    const words = label === undefined || style === "code" ? `\`${shown}\`` : shown;
    return id === undefined ? words : `[${words}](symbol:${encodeURIComponent(id)})`;
  });
}
