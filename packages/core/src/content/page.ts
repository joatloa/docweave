import { readPageSettings } from "../config/page-settings.js";
import { cleanSource, parseYaml } from "../config/yaml.js";
import type { Problem, SourcePage } from "../model.js";
import type { BlockRegistry } from "./block-registry.js";
import { checkBlocks } from "./check-blocks.js";
import { parseMarkdown } from "./markdown.js";
import { blocksFromYaml } from "./yaml-blocks.js";

const FRONT_MATTER = /^---[ \t]*\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/;

/** Parses one page file. It always returns a page, so one mistake never hides the others. */
export function parsePage(
  { file, route }: { file: string; route: string },
  source: string,
  registry: BlockRegistry,
  problems: Problem[],
): SourcePage {
  const isMarkdown = file.endsWith(".md");
  const { yaml, blocks } = isMarkdown
    ? splitMarkdownPage(file, cleanSource(source), problems)
    : splitDataPage(file, cleanSource(source), problems);

  return {
    file,
    route,
    source,
    settings: readPageSettings(yaml, file, isMarkdown, problems),
    contents: checkBlocks(blocks, registry, file, problems),
  };
}

/** Settings are between `---` lines, and everything below is content. */
function splitMarkdownPage(file: string, text: string, problems: Problem[]) {
  const [head = "", settings = ""] = FRONT_MATTER.exec(text) ?? [];
  const yaml = parseYaml(settings, file, problems, 2);
  return { yaml, blocks: parseMarkdown(text.slice(head.length), file, problems, head.split("\n").length) };
}

/** YAML and JSON pages have settings, and blocks under `contents`. */
function splitDataPage(file: string, text: string, problems: Problem[]) {
  const yaml = parseYaml(text, file, problems);
  if (yaml.isValid && yaml.data.contents === undefined) {
    const message = 'This page has no `contents`. If it is data and not a page, start its name with "_"';
    problems.push({ file, message });
  }
  return { yaml, blocks: blocksFromYaml(yaml, file, problems) };
}
