import { type ParsedYaml, isRecord } from "../config/yaml.js";
import type { Problem } from "../problem.js";
import type { Block } from "./blocks.js";

/** Converts a `contents` list into blocks. */
export function blocksFromYaml(yaml: ParsedYaml, file: string, problems: Problem[]): Block[] {
  function convert(value: unknown, path: (string | number)[]): Block[] {
    if (value === undefined) return [];

    if (!Array.isArray(value)) {
      problems.push({ file, line: yaml.lineOf(path), message: "`contents` must be a list" });
      return [];
    }

    return value.flatMap((item: unknown, index) => {
      const itemPath = [...path, index];
      const line = yaml.lineOf(itemPath);

      if (!isRecord(item) || typeof item.type !== "string") {
        problems.push({ file, line, message: "Each item in `contents` needs a `type`" });
        return [];
      }

      const { type, contents, ...props } = item;

      const children = convert(contents, [...itemPath, "contents"]);
      // `text` on any component is a shorthand for one Markdown child.
      if (type !== "markdown" && typeof props.text === "string") {
        children.unshift({ type: "markdown", props: { text: props.text }, contents: [], line });
        delete props.text;
      }

      return [{ type: type as string, props, contents: children, line }];
    });
  }
  return convert(yaml.data.contents, ["contents"]);
}
