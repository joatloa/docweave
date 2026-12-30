import type { OptionSchema, OptionSchemas } from "@docweave/plugin";
import { isIconName, isSafeUrl } from "./validate.js";

type Result = { value: unknown } | { problem: string };

/**
 * Checks options against their schemas and converts them to the promised types.
 * Returns undefined if there was a mistake. `owner` is the block or plugin.
 */
export function readOptions(
  owner: string,
  schemas: OptionSchemas,
  given: Record<string, unknown>,
  report: (message: string) => void,
): Record<string, unknown> | undefined {
  const values: Record<string, unknown> = {};
  let isValid = true;
  const refuse = (message: string) => {
    isValid = false;
    report(message);
  };

  for (const name of Object.keys(given)) {
    if (!Object.hasOwn(schemas, name)) refuse(`"${owner}" has no "${name}" option`);
  }

  for (const [name, schema] of Object.entries(schemas)) {
    const value = given[name];
    if (value === undefined) {
      if (schema.required) refuse(`"${owner}" needs "${name}"`);
      continue;
    }
    const result = readOption(schema, value);
    if ("problem" in result) refuse(`"${name}" on "${owner}" ${result.problem}`);
    else values[name] = result.value;
  }

  return isValid ? values : undefined;
}

/** Options in Markdown are always text, so text is accepted for every kind. */
function readOption(schema: OptionSchema, value: unknown): Result {
  switch (schema.kind) {
    case "number": {
      const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
      return typeof number === "number" && Number.isFinite(number) ? { value: number } : { problem: "must be a number" };
    }
    case "boolean": {
      if (typeof value === "boolean") return { value };
      return value === "true" || value === "false" ? { value: value === "true" } : { problem: "must be true or false" };
    }
    case "list": {
      const items: unknown = typeof value === "string" ? splitList(value) : value;
      const isList = Array.isArray(items) && items.every((item) => typeof item === "string");
      return isList ? { value: items } : { problem: "must be a list of texts" };
    }
    default:
      return typeof value === "string" ? readText(schema, value) : { problem: "must be text" };
  }
}

function readText(schema: Extract<OptionSchema, { kind: "text" | "url" | "icon" }>, value: string): Result {
  if (schema.kind === "text" && schema.values && !schema.values.includes(value)) {
    return { problem: `must be one of: ${schema.values.join(", ")}` };
  }
  if (schema.kind === "url" && !isSafeUrl(value)) return { problem: `uses a link type that isn't allowed: ${value}` };
  if (schema.kind === "icon" && !isIconName(value)) return { problem: `is not an icon name: ${value}` };
  return { value };
}

function splitList(text: string): string[] {
  return text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
