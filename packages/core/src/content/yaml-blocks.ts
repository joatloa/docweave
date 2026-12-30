import { readOptions } from "../config/options.js";
import { type ParsedYaml, type Path, isRecord } from "../config/yaml.js";
import type { Block, MarkdownBlock, Problem } from "../model.js";
import { MARKDOWN } from "./block-registry.js";

/** Converts the `contents` of a YAML or JSON page into blocks. Components are not checked yet. */
export function blocksFromYaml(yaml: ParsedYaml, file: string, problems: Problem[]): Block[] {
  function toBlocks(value: unknown, path: Path): Block[] {
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      problems.push({ file, line: yaml.lineOf(path), message: "`contents` must be a list" });
      return [];
    }
    return value.flatMap((item: unknown, index) => toBlock(item, [...path, index]) ?? []);
  }

  function toBlock(item: unknown, path: Path): Block | undefined {
    const line = yaml.lineOf(path);
    if (!isRecord(item) || typeof item.type !== "string") {
      problems.push({ file, line, message: "Each item in `contents` needs a `type`" });
      return undefined;
    }

    const { type, contents, ...options } = item;
    if (type === MARKDOWN) return toMarkdown(options, line);

    const children = toBlocks(contents, [...path, "contents"]);
    // `text` on a component is a shorthand for one Markdown child.
    if (typeof options.text === "string") {
      children.unshift({ kind: "markdown", source: options.text, line });
      delete options.text;
    }
    return { kind: "component", name: item.type, options, children, line };
  }

  function toMarkdown(options: Record<string, unknown>, line: number): MarkdownBlock {
    const report = (message: string) => void problems.push({ file, line, message });
    const checked = readOptions(MARKDOWN, { text: { kind: "text", required: true } }, options, report);
    return { kind: "markdown", source: checked ? (checked.text as string) : "", line };
  }

  return toBlocks(yaml.data.contents, ["contents"]);
}
