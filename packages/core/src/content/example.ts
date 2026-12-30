import type { Example } from "@docweave/plugin";

const FENCE = /^([ \t]*)(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)(?:^[ \t]*\2[`~]*[ \t]*$|$(?![\s\S]))\n?/gm;

export interface ParsedExample {
  example: Pick<Example, "files" | "output">;
  /** The Markdown around the code. */
  description: string;
}

/**
 * Reads the Markdown inside an example. Code blocks are its files, a block
 * marked `output` is what it prints, and the rest describes it. The result
 * says nothing about how, or whether, the code can run.
 */
export function parseExample(source: string): ParsedExample {
  const files: { name?: string; language: string; code: string }[] = [];

  let output: string | undefined;

  const description = source.replace(FENCE, (_, indent: string, _fence: string, info: string, body: string) => {
    const code = body.replaceAll(new RegExp(`^${indent}`, "gm"), "").replace(/\n$/, "");
    const { language, title } = parseFenceInfo(info);
    if (language === "output") output = code;
    else files.push({ language, code, ...(title !== undefined && { name: title }) });
    return "";
  });

  return { example: { files, ...(output !== undefined && { output }) }, description: description.trim() };
}

/** Reads what follows the backticks: a language and an optional `title="..."`. */
export function parseFenceInfo(info: string): { language: string; title?: string } {
  const language = /^[\w+#.-]+/.exec(info.trim())?.[0] ?? "text";

  const title = /\btitle="([^"]*)"/.exec(info)?.[1];

  return { language, ...(title !== undefined && { title }) };
}
