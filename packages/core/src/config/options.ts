import type { OptionSchema, OptionSchemas } from "@docweave/plugin";
import { isIconName, isSafeUrl } from "./validate.js";

export interface ReadOptions {
  values: Record<string, unknown>;
  messages: string[];
}

/** Checks options against their schemas and converts them to the promised types. */
export function readOptions(owner: string, schemas: OptionSchemas, given: Record<string, unknown>): ReadOptions {
  const values: Record<string, unknown> = {};
  const messages: string[] = [];

  for (const name of Object.keys(given)) {
    if (!Object.hasOwn(schemas, name)) messages.push(`"${owner}" has no "${name}" option`);
  }
  for (const [name, schema] of Object.entries(schemas)) {
    const value = given[name];
    if (value === undefined) {
      if (schema.required) messages.push(`"${owner}" needs "${name}"`);
      continue;
    }
    const result = readOption(schema, value);
    if (result.problem === undefined) values[name] = result.value;
    else messages.push(`"${name}" on "${owner}" ${result.problem}`);
  }
  return { values, messages };
}

function readOption(schema: OptionSchema, value: unknown): { value?: unknown; problem?: string } {
  switch (schema.kind) {
    case "number": {
      // Markdown options are always text, so numbers in text are accepted.
      const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
      return typeof number === "number" && Number.isFinite(number) ? { value: number } : { problem: "must be a number" };
    }
    case "boolean":
      if (typeof value === "boolean") return { value };
      return value === "true" || value === "false" ? { value: value === "true" } : { problem: "must be true or false" };
    case "list": {
      const items: unknown[] = typeof value === "string" ? value.split(",").map((item) => item.trim()).filter(Boolean) : Array.isArray(value) ? value : [null];
      return items.every((item) => typeof item === "string") ? { value: items } : { problem: "must be a list of texts" };
    }
    default: {
      if (typeof value !== "string") return { problem: "must be text" };
      if (schema.kind === "text" && schema.values && !schema.values.includes(value)) {
        return { problem: `must be one of: ${schema.values.join(", ")}` };
      }
      if (schema.kind === "url" && !isSafeUrl(value)) return { problem: `uses a link type that isn't allowed: ${value}` };
      if (schema.kind === "icon" && !isIconName(value)) return { problem: `is not an icon name: ${value}` };
      return { value };
    }
  }
}
