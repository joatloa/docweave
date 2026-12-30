import { readOptions } from "../config/options.js";
import type { Block, ComponentBlock, Problem } from "../model.js";
import { type BlockRegistry, MARKDOWN, type RegisteredBlock } from "./block-registry.js";

type Report = (message: string) => void;

/**
 * Checks blocks against the definitions of their components. Returns the valid
 * ones, with their options converted, so the renderer never sees a mistake.
 */
export function checkBlocks(
  blocks: readonly Block[],
  registry: BlockRegistry,
  file: string,
  problems: Problem[],
  parent?: string,
): Block[] {
  return blocks.flatMap((block): Block[] => {
    const report: Report = (message) => void problems.push({ file, line: block.line, message });

    if (block.kind === "markdown") return isAllowedIn(parent, MARKDOWN, registry, report) ? [block] : [];

    const options = checkComponent(block, registry, parent, report);
    // Checked even if this block is wrong, so all mistakes are reported at once.
    const children = checkBlocks(block.children, registry, file, problems, block.name);
    return options ? [{ ...block, options, children }] : [];
  });
}

/** Returns the converted options, or undefined if anything about the component is wrong. */
function checkComponent(
  { name, options }: ComponentBlock,
  registry: BlockRegistry,
  parent: string | undefined,
  report: Report,
): Record<string, unknown> | undefined {
  const entry = registry.get(name);
  if (!entry) {
    report(`Unknown component "${name}". If a plugin adds it, list the plugin in docweave.yaml`);
    return undefined;
  }

  const isAllowed = isAllowedIn(parent, name, registry, report);
  const checked = readOptions(name, entry.options, options, report);
  if (!isAllowed || !checked) return undefined;

  const message = customMessage(entry, checked);
  if (message === undefined) return checked;
  report(message);
  return undefined;
}

function isAllowedIn(parent: string | undefined, name: string, registry: BlockRegistry, report: Report): boolean {
  const allowed = parent === undefined ? undefined : registry.get(parent)?.children;
  if (allowed && !allowed.includes(name)) {
    const isEmpty = allowed.length === 0;
    report(`"${parent}" ${isEmpty ? "can't have content inside it" : `can only contain "${allowed.join('", "')}"`}`);
    return false;
  }

  const requiredParent = registry.get(name)?.parent;
  if (requiredParent !== undefined && requiredParent !== parent) {
    report(`"${name}" must be directly inside "${requiredParent}"`);
    return false;
  }
  return true;
}

/** Runs the definition's own check. */
function customMessage({ definition, plugin }: RegisteredBlock, options: Record<string, unknown>): string | undefined {
  try {
    return definition.validate?.(options);
  } catch (error) {
    return `"${definition.name}" from plugin "${plugin}" couldn't check its options: ${String(error)}`;
  }
}
