import type { BlockDefinition, OptionSchemas } from "@docweave/plugin";
import { readOptions } from "../config/options.js";
import type { Problem } from "../problem.js";

/** One piece of page content. Markdown, YAML and JSON all become blocks. */
export interface Block {
  type: string;
  props: Record<string, unknown>;
  contents: Block[];
  line: number;
}

/** A block that pages can use, and where it came from. */
export interface RegisteredBlock {
  definition: BlockDefinition;
  options: OptionSchemas;
  children?: readonly string[];
  parent?: string;
  /** Missing for built-in blocks. */
  plugin?: string;
  /** The built-in block that this one replaces. */
  original?: RegisteredBlock;
}

export type BlockRegistry = ReadonlyMap<string, RegisteredBlock>;

/** Plain Markdown between other blocks. It is the only block that isn't in the registry. */
export const MARKDOWN = "markdown";

/** Combines the built-in blocks with those of plugins. Two owners of one name are an error. */
export function createBlockRegistry(
  builtIn: readonly BlockDefinition[],
  added: readonly { plugin: string; blocks: readonly BlockDefinition[] }[],
): { blocks: BlockRegistry; messages: string[] } {
  const blocks = new Map<string, RegisteredBlock>();
  const messages: string[] = [];

  for (const definition of builtIn) blocks.set(definition.name, register(definition));

  for (const { plugin, blocks: definitions } of added) {
    for (const definition of definitions) {
      const { name } = definition;

      const existing = blocks.get(name);

      if (typeof name !== "string" || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name) || name === MARKDOWN) {
        messages.push(`Plugin "${plugin}" has a block with an invalid name: ${name}`);
      } else if (typeof definition.render !== "function") {
        messages.push(`Block "${name}" in plugin "${plugin}" needs a "render" function`);
      } else if (existing?.plugin !== undefined) {
        messages.push(`Plugins "${existing.plugin}" and "${plugin}" both define the block "${name}"`);
      } else if (existing && !definition.replaces) {
        messages.push(`Plugin "${plugin}" defines "${name}", which is a built-in block. Set "replaces: true" if that is intended`);
      } else if (!existing && definition.replaces) {
        messages.push(`Plugin "${plugin}" replaces "${name}", but there is no built-in block with that name`);
      } else {
        blocks.set(name, register(definition, plugin, existing));
      }
    }
  }

  return { blocks, messages };
}

function register(definition: BlockDefinition, plugin?: string, original?: RegisteredBlock): RegisteredBlock {
  const children = definition.children ?? original?.children;
  const parent = definition.parent ?? original?.parent;

  return {
    definition,
    options: { ...original?.options, ...definition.options },
    ...(children && { children }),
    ...(parent !== undefined && { parent }),
    ...(plugin !== undefined && { plugin }),
    ...(original && { original }),
  };
}

/** Checks blocks and drops the invalid ones, so the renderer only sees valid input. */
export function validateBlocks(blocks: Block[], registry: BlockRegistry, file: string, problems: Problem[], parent?: string): Block[] {
  return blocks.filter((block) => {
    const messages = validateBlock(block, registry, parent);
    for (const message of messages) problems.push({ file, line: block.line, message });

    block.contents = validateBlocks(block.contents, registry, file, problems, block.type);

    return messages.length === 0;
  });
}

function validateBlock(block: Block, registry: BlockRegistry, parent: string | undefined): string[] {
  const { type } = block;
  const entry = registry.get(type);
  if (!entry && type !== MARKDOWN) return [`Unknown component "${type}". If a plugin adds it, list the plugin in docweave.yaml`];

  const messages: string[] = [];
  const allowed = parent === undefined ? undefined : registry.get(parent)?.children;
  if (allowed && !allowed.includes(type)) {
    messages.push(
      allowed.length === 0 ? `"${parent}" can't have content inside it` : `"${parent}" can only contain "${allowed.join('", "')}"`,
    );
  } else if (entry?.parent !== undefined && entry.parent !== parent) {
    messages.push(`"${type}" must be directly inside "${entry.parent}"`);
  }

  const options = readOptions(type, entry?.options ?? { text: { kind: "text", required: true } }, block.props);
  messages.push(...options.messages);
  block.props = options.values;
  if (messages.length === 0 && entry?.definition.validate) {
    try {
      const message = entry.definition.validate(options.values);
      if (message !== undefined) messages.push(message);
    } catch (error) {
      messages.push(`"${type}" from plugin "${entry.plugin}" couldn't check its options: ${String(error)}`);
    }
  }

  return messages;
}
