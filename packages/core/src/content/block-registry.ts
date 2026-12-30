import type { BlockDefinition, OptionSchemas } from "@docweave/plugin";
import type { Problem } from "../model.js";

/** The components that pages can use, by name. */
export type BlockRegistry = ReadonlyMap<string, RegisteredBlock>;

/** The definition of a component, and where it came from. */
export interface RegisteredBlock {
  definition: BlockDefinition;
  /** With those of the block it replaces, like the two below. */
  options: OptionSchemas;
  children?: readonly string[];
  parent?: string;
  /** Missing for built-in blocks. */
  plugin?: string;
  /** The built-in block that this one replaces. */
  original?: RegisteredBlock;
}

/** What Markdown is called where blocks are named. No component can have this name. */
export const MARKDOWN = "markdown";

const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** Combines the built-in blocks with those of plugins. Two owners of one name are an error. */
export function createBlockRegistry(
  builtIn: readonly BlockDefinition[],
  added: readonly { plugin: string; blocks: readonly BlockDefinition[] }[],
  problems: Problem[],
): BlockRegistry {
  const registry = new Map<string, RegisteredBlock>();
  for (const definition of builtIn) registry.set(definition.name, register(definition));

  for (const { plugin, blocks } of added) {
    for (const definition of blocks) {
      const existing = registry.get(definition.name);
      const message = conflict(definition, plugin, existing);

      if (message === undefined) {
        registry.set(definition.name, register(definition, plugin, existing));
      }
      else {
        problems.push({ file: "docweave.yaml", message });
      }
    }
  }
  return registry;
}

function register(definition: BlockDefinition, plugin?: string, original?: RegisteredBlock): RegisteredBlock {
  return {
    definition,
    options: { ...original?.options, ...definition.options },
    children: definition.children ?? original?.children,
    parent: definition.parent ?? original?.parent,
    plugin,
    original,
  };
}

function conflict(definition: BlockDefinition, plugin: string, existing: RegisteredBlock | undefined): string | undefined {
  const { name, render, replaces } = definition;

  if (typeof name !== "string" || !NAME.test(name) || name === MARKDOWN) {
    return `Plugin "${plugin}" has a block with an invalid name: ${name}`;
  }

  if (typeof render !== "function") return `Block "${name}" in plugin "${plugin}" needs a "render" function`;

  if (existing?.plugin !== undefined) return `Plugins "${existing.plugin}" and "${plugin}" both define the block "${name}"`;

  if (existing && !replaces) {
    return `Plugin "${plugin}" defines "${name}", which is a built-in block. Set "replaces: true" if that is intended`;
  }

  if (!existing && replaces) {
    return `Plugin "${plugin}" replaces "${name}", but there is no built-in block with that name`;
  }

  return undefined;
}
