import type { Block, ComponentBlock, Problem } from "../model.js";

const TAG = /<(\/?)([A-Z][A-Za-z0-9]*)((?:\s+[a-zA-Z][\w-]*(?:=(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>/y;
const ATTRIBUTE = /([a-zA-Z][\w-]*)(?:=(?:"([^"]*)"|'([^']*)'))?/g;
const FENCE = /[ \t]*(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/y;
const BACKTICKS = /`+/y;

/**
 * Splits Markdown into component tags and the plain Markdown between them.
 * Components are not checked yet.
 *
 * An opening tag only counts at the start of a line, or straight after another
 * tag, so prose such as "Vec<String>" is left alone. Code is never scanned.
 */
export function parseMarkdown(source: string, file: string, problems: Problem[], firstLine = 1): Block[] {
  const blocks: Block[] = [];
  /** The tags around the current position, outermost first. */
  const open: { tag: string; block: ComponentBlock }[] = [];

  let position = 0;
  /** Where the Markdown began that isn't in a block yet. */
  let textStart = 0;
  let canOpenTag = true;

  const lineAt = (offset: number) => firstLine + source.slice(0, offset).split("\n").length - 1;
  const report = (message: string, line = lineAt(position)) => void problems.push({ file, line, message });
  const add = (block: Block) => void (open.at(-1)?.block.children ?? blocks).push(block);

  /** Turns the Markdown up to here into a block, and continues after what is here. */
  function endText(next: number): void {
    const text = source.slice(textStart, position);
    if (text.trim() !== "") {
      add({ kind: "markdown", source: dedent(text), line: lineAt(textStart + text.search(/\S/)) });
    }
    position = textStart = next;
  }

  function readTag([whole, slash, tag = "", attributes = "", selfClosing]: RegExpExecArray): void {
    const line = lineAt(position);
    endText(position + whole.length);

    if (!slash) {
      const name = toComponentName(tag);
      const block: ComponentBlock = { kind: "component", name, options: parseAttributes(attributes), children: [], line };
      add(block);
      if (!selfClosing) open.push({ tag, block });
    } else if (open.at(-1)?.tag === tag) {
      open.pop();
    } else {
      report(`</${tag}> has no matching <${tag}>`, line);
    }
  }

  while (position < source.length) {
    const isLineStart = position === 0 || source[position - 1] === "\n";
    if (isLineStart) canOpenTag = true;

    // ----- Code and escaped characters are skipped
    const codeEnd = (isLineStart ? endOfFence(source, position) : undefined) ?? endOfCodeSpan(source, position);
    if (codeEnd !== undefined || source[position] === "\\") {
      position = codeEnd ?? position + 2;
      canOpenTag = false;
      continue;
    }

    // ----- Comments are dropped
    if (source.startsWith("<!--", position)) {
      const end = source.indexOf("-->", position);
      endText(end === -1 ? source.length : end + 3);
      continue;
    }

    // ----- Tags become blocks
    if (source[position] === "<") {
      const match = matchAt(TAG, source, position);
      const closesCurrent = match?.[1] === "/" && open.at(-1)?.tag === match[2];
      if (match && (closesCurrent || canOpenTag)) {
        readTag(match);
        canOpenTag = true;
        continue;
      }
      if (!match && canOpenTag && /^<\/?[A-Z]/.test(source.slice(position, position + 3))) {
        report('Can\'t read this tag. Options look like name="value"');
      }
    }

    // ----- Anything else is text
    if (/\S/.test(source[position]!)) canOpenTag = false;
    position++;
  }

  // An escape at the very end can move past it.
  position = source.length;
  endText(position);
  for (const { tag, block } of open) report(`<${tag}> is never closed`, block.line);
  return blocks;
}

// ----- Code

/** The end of the fenced code block that starts here, if one does. */
function endOfFence(source: string, position: number): number | undefined {
  const fence = matchAt(FENCE, source, position)?.[1];
  if (!fence) return undefined;
  const close = new RegExp(`\\n[ \\t]*\\${fence[0]}{${fence.length},}[ \\t]*(?=\\n|$)`, "g");
  close.lastIndex = position;
  return close.exec(source) ? close.lastIndex : source.length;
}

/** The end of the `code` that starts here. Backticks that nothing closes are only skipped themselves. */
function endOfCodeSpan(source: string, position: number): number | undefined {
  const ticks = matchAt(BACKTICKS, source, position)?.[0];
  if (!ticks) return undefined;
  const start = position + ticks.length;
  const close = new RegExp(`(?<!\`)${ticks}(?!\`)`, "g");
  close.lastIndex = start;
  const end = close.exec(source) ? close.lastIndex : undefined;
  // A code span can't cross a blank line.
  return end === undefined || /\n[ \t]*\n/.test(source.slice(position, end)) ? start : end;
}

function matchAt(pattern: RegExp, source: string, position: number): RegExpExecArray | null {
  pattern.lastIndex = position;
  return pattern.exec(source);
}

// ----- Tags

/** "CodeGroup" in Markdown is "code-group" in YAML. */
function toComponentName(tag: string): string {
  return tag.replace(/(?<=[a-z0-9])(?=[A-Z])/g, "-").toLowerCase();
}

function parseAttributes(source: string): Record<string, unknown> {
  const options: Record<string, unknown> = {};
  for (const [, name, double, single] of source.matchAll(ATTRIBUTE)) options[name!] = double ?? single ?? true;
  return options;
}

// ----- Text

/** Removes shared indentation, so indented tag contents don't turn into code blocks. */
function dedent(text: string): string {
  const [first = "", ...rest] = text.split("\n");

  // Text that starts mid-line, after a tag, says nothing about indentation.
  const measured = rest.filter((line) => line.trim() !== "");
  if (first.trim() !== "" && /^\s/.test(first)) measured.push(first);
  if (measured.length === 0) return text.trim();

  const indent = Math.min(...measured.map((line) => line.length - line.trimStart().length));
  const start = first.trim() === "" ? "" : first.replace(/^\s+/, (space) => space.slice(indent));
  return [start, ...rest.map((line) => line.slice(indent))]
    .join("\n")
    .replace(/^(?:[ \t]*\n)+/, "")
    .trimEnd();
}
