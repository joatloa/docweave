import { INHERITABLE, type Inheritable, readInheritable } from "../config/layout.js";
import { SettingsReader, defined } from "../config/settings-reader.js";
import { type ParsedYaml, cleanSource, parseYaml } from "../config/yaml.js";
import type { Problem } from "../problem.js";
import { type Block, type BlockRegistry, validateBlocks } from "./blocks.js";
import { parseMarkdown } from "./markdown.js";
import { blocksFromYaml } from "./yaml-blocks.js";

const FRONT_MATTER = /^---[ \t]*\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/;

/** What a page says about itself. The filesystem and its folders say the rest. */
export interface PageSettings extends Inheritable {
  title?: string;
  /** A shorter name for the sidebar. */
  label?: string;
  description?: string;
  icon?: string;
  tab?: boolean;
}

export interface ParsedPage {
  file: string;
  settings: PageSettings;
  contents: Block[];
  problems: Problem[];
}

/** Parses one page. It always returns a page, so one mistake never hides the others. */
export function parsePage(file: string, source: string, blocks: BlockRegistry): ParsedPage {
  const problems: Problem[] = [];
  const text = cleanSource(source);
  const isMarkdown = file.endsWith(".md");
  let yaml: ParsedYaml;
  let contents: Block[];

  if (isMarkdown) {
    const matter = FRONT_MATTER.exec(text);
    const head = matter?.[0] ?? "";

    yaml = parseYaml(matter?.[1] ?? "", file, problems, 2);
    contents = parseMarkdown(text.slice(head.length), file, problems, head.split("\n").length);
  } else {
    yaml = parseYaml(text, file, problems);
    contents = blocksFromYaml(yaml, file, problems);

    if (problems.length === 0 && yaml.data.contents === undefined) {
      problems.push({ file, message: 'This page has no `contents`. If it is data and not a page, start its name with "_"' });
    }
  }

  const read = new SettingsReader(yaml, file, problems);

  const keys = ["title", "label", "description", "icon", "tab", ...INHERITABLE];
  const data = read.group(yaml.data, [], isMarkdown ? keys : [...keys, "contents"], { order: '"order" goes in the folder\'s layout.yaml' }) ?? {};

  const settings: PageSettings = {
    ...defined<PageSettings>({
      title: read.text(data, "title"),
      label: read.text(data, "label"),
      description: read.text(data, "description"),
      icon: read.icon(data),
      tab: read.flag(data, "tab"),
    }),
    ...readInheritable(read, data, file),
  };

  return { file, settings, contents: validateBlocks(contents, blocks, file, problems), problems };
}
