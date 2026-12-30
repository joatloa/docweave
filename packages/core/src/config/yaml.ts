import { LineCounter, parseDocument } from "yaml";
import type { Problem } from "../model.js";

export type Path = (string | number)[];

export interface ParsedYaml {
  data: Record<string, unknown>;
  /** False if there was a mistake in the YAML itself. `data` is then empty. */
  isValid: boolean;
  lineOf(path: Path): number;
}

/** Reads YAML, or JSON since it is valid YAML, keeping line numbers for error messages. */
export function parseYaml(source: string, file: string, problems: Problem[], firstLine = 1): ParsedYaml {
  const lineCounter = new LineCounter();
  const document = parseDocument(source, { lineCounter });
  const toLine = (offset: number) => lineCounter.linePos(offset).line + firstLine - 1;

  for (const error of document.errors) {
    problems.push({ file, line: toLine(error.pos[0]), message: error.message.split("\n")[0] ?? error.message });
  }

  const value: unknown = document.errors.length > 0 ? {} : (document.toJS() ?? {});
  if (!isRecord(value)) problems.push({ file, line: firstLine, message: "Expected a list of `key: value` settings" });

  return {
    data: isRecord(value) ? value : {},
    isValid: document.errors.length === 0 && isRecord(value),
    lineOf(path) {
      const node = document.getIn(path, true) as { range?: [number, number, number] } | undefined;
      return node?.range ? toLine(node.range[0]) : firstLine;
    },
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Removes differences between editors and operating systems. */
export function cleanSource(source: string): string {
  return source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}
