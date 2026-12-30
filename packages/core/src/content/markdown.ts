import type { Problem } from "../problem.js";
import type { Block } from "./blocks.js";

const TAG = /<(\/?)([A-Z][A-Za-z0-9]*)((?:\s+[a-zA-Z][\w-]*(?:=(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>/y;
const ATTRIBUTE = /([a-zA-Z][\w-]*)(?:=(?:"([^"]*)"|'([^']*)'))?/g;
const FENCE = /[ \t]*(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/y;

/**
 * Splits Markdown into component tags and the plain Markdown between them.
 *
 * An opening tag only counts at the start of a line, or straight after another
 * tag, so prose such as "Vec<String>" is left alone. Code is never scanned.
 */
export function parseMarkdown(source: string, file: string, problems: Problem[], firstLine = 1): Block[] {
  const root: Block = { type: "root", props: {}, contents: [], line: firstLine };
  const stack: { block: Block; tag: string }[] = [{ block: root, tag: "" }];
  const top = () => stack[stack.length - 1]!;
  const lineAt = (offset: number) => firstLine + source.slice(0, offset).split("\n").length - 1;

  let position = 0;
  let textStart = 0;
  let onlyTagsSoFar = true;

  function flushText(end: number): void {
    const text = source.slice(textStart, end);
    if (text.trim() === "") return;
    const line = lineAt(textStart + text.search(/\S/));
    top().block.contents.push({ type: "markdown", props: { text: dedent(text) }, contents: [], line });
  }

  while (position < source.length) {
    if (position === 0 || source[position - 1] === "\n") {
      onlyTagsSoFar = true;
      const fence = matchAt(FENCE, source, position)?.[1];
      if (fence) {
        const close = new RegExp(`\\n[ \\t]*\\${fence[0]}{${fence.length},}[ \\t]*(?=\\n|$)`, "g");
        close.lastIndex = position;
        position = close.exec(source) ? close.lastIndex : source.length;
        continue;
      }
    }

    const character = source[position];

    if (character === "`") {
      const run = /`+/y;
      run.lastIndex = position;
      const ticks = run.exec(source)![0];
      const close = new RegExp(`(?<!\`)${ticks}(?!\`)`, "g");
      close.lastIndex = position + ticks.length;
      const end = close.exec(source) ? close.lastIndex : -1;
      // A code span can't cross a blank line.
      const isSpan = end !== -1 && !/\n[ \t]*\n/.test(source.slice(position, end));
      position = isSpan ? end : position + ticks.length;
      onlyTagsSoFar = false;
      continue;
    }

    if (character === "\\") {
      position += 2;
      onlyTagsSoFar = false;
      continue;
    }

    if (source.startsWith("<!--", position)) {
      flushText(position);
      const end = source.indexOf("-->", position);
      position = textStart = end === -1 ? source.length : end + 3;
      continue;
    }

    if (character === "<") {
      const match = matchAt(TAG, source, position);
      const [whole = "", slash, name = "", attributes = "", selfClosing] = match ?? [];
      const closesTop = slash === "/" && top().tag === name;

      if (match && (closesTop || onlyTagsSoFar)) {
        flushText(position);
        if (closesTop) {
          stack.pop();
        } else if (slash) {
          problems.push({ file, line: lineAt(position), message: `</${name}> has no matching <${name}>` });
        } else {
          const block: Block = { type: toType(name), props: parseAttributes(attributes), contents: [], line: lineAt(position) };
          top().block.contents.push(block);
          if (!selfClosing) stack.push({ block, tag: name });
        }
        position = textStart = position + whole.length;
        onlyTagsSoFar = true;
        continue;
      }
      if (!match && onlyTagsSoFar && /^<\/?[A-Z]/.test(source.slice(position, position + 3))) {
        problems.push({ file, line: lineAt(position), message: 'Can\'t read this tag. Options look like name="value"' });
      }
    }

    if (!/\s/.test(character!)) onlyTagsSoFar = false;
    position++;
  }

  flushText(source.length);
  for (const { block, tag } of stack.slice(1)) {
    problems.push({ file, line: block.line, message: `<${tag}> is never closed` });
  }
  return root.contents;
}

function matchAt(pattern: RegExp, source: string, position: number): RegExpExecArray | null {
  pattern.lastIndex = position;
  return pattern.exec(source);
}

/** "CodeGroup" in Markdown is "code-group" in YAML. */
function toType(tag: string): string {
  return tag.replace(/(?<=[a-z0-9])(?=[A-Z])/g, "-").toLowerCase();
}

function parseAttributes(source: string): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  for (const [, name, double, single] of source.matchAll(ATTRIBUTE)) {
    props[name!] = double ?? single ?? true;
  }
  return props;
}

/** Removes shared indentation, so indented tag contents don't turn into code blocks. */
function dedent(text: string): string {
  const lines = text.split("\n");

  // Text that starts mid-line, after a tag, says nothing about indentation.
  const measured = lines.slice(1).filter((line) => line.trim() !== "");

  const first = lines[0]!;
  if (first.trim() !== "" && /^\s/.test(first)) measured.push(first);

  const indent = Math.min(...measured.map((line) => line.length - line.trimStart().length));
  if (!Number.isFinite(indent)) return text.trim();

  return [first.trim() === "" ? "" : first.replace(/^\s+/, (space) => space.slice(indent)), ...lines.slice(1).map((line) => line.slice(indent))]
    .join("\n")
    .replace(/^(?:[ \t]*\n)+/, "")
    .trimEnd();
}
