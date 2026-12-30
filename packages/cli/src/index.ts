import { parseArgs } from "node:util";
import { build, check } from "./commands/build.js";
import { dev } from "./commands/dev.js";
import { listPlugins } from "./commands/list-plugins.js";

const USAGE = `Usage: docweave <command> [project folder]

Commands:
  dev      Preview the site and update it as you edit
  build    Write the finished website
  check    Find mistakes without writing anything
  plugins  Show the project's plugins and what they add

Options:
  --out <folder>   Where build writes the site (default: dist, or dist-internal with --internal)
  --internal       Include pages marked "internal" in build and check
  --port <number>  Port for dev (default: 4000)`;

/** Runs one command and returns the process exit code. */
export async function run(args: string[]): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        out: { type: "string" },
        internal: { type: "boolean" },
        port: { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    });
    const [command, root = ".", ...extra] = positionals;
    if (extra.length > 0) throw new Error(`Unexpected argument: ${extra[0]}`);

    if (values.help || command === "help") {
      console.log(USAGE);
      return 0;
    }

    switch (command) {
      case "dev":
        return await dev(root, readPort(values.port));
      case "build":
        return await build(root, values);
      case "check":
        return await check(root, values);
      case "plugins":
        return await listPlugins(root);
      default:
        throw new Error(command === undefined ? USAGE : `Unknown command: ${command}\n\n${USAGE}`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return 1;
  }
}

function readPort(text = "4000"): number {
  const port = Number(text);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`Not a port number: ${text}`);
  return port;
}
