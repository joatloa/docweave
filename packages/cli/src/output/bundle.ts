import { stat } from "node:fs/promises";
import type { OutputChunk } from "rolldown";

export interface Bundle {
  /** By path inside `_docweave`. */
  files: Map<string, string | Uint8Array>;
  messages: string[];
}

/** The last result, because most changes in `dev` are to pages. */
let last: { key: string; sources: Map<string, number>; bundle: Bundle } | undefined;

/**
 * Turns the browser code of plugins into files that browsers can load. It
 * accepts TypeScript, JSX and imports from npm. Code shared by several blocks
 * goes into files of its own. `entries` maps output paths to source files.
 */
export async function bundleClients(entries: ReadonlyMap<string, string>): Promise<Bundle> {
  if (entries.size === 0) return { files: new Map(), messages: [] };
  const key = JSON.stringify([...entries]);
  if (last?.key === key && (await isUnchanged(last.sources))) return last.bundle;

  // ----- Bundle
  // Loaded here because most sites have no plugin with browser code.
  const { rolldown } = await import("rolldown");
  const files = new Map<string, string | Uint8Array>();
  const messages: string[] = [];
  const sources = new Set<string>();
  try {
    const build = await rolldown({
      input: Object.fromEntries([...entries].map(([path, source]) => [path.replace(/\.js$/, ""), source])),
      platform: "browser",
      // Many packages, React among them, choose their smaller version with this.
      transform: { define: { "process.env.NODE_ENV": '"production"' } },
      // Imports that couldn't be found are reported below, with the file that needs them.
      onLog: () => {},
    });
    const { output } = await build.generate({
      format: "es",
      minify: true,
      entryFileNames: "[name].js",
      chunkFileNames: "plugins/shared/[name]-[hash].js",
      assetFileNames: "plugins/shared/[name]-[hash][extname]",
    });
    await build.close();

    // ----- Read the result
    const chunks = output.filter((file): file is OutputChunk => file.type === "chunk");
    const names = new Set(chunks.map(({ fileName }) => fileName));
    for (const file of output) files.set(file.fileName, file.type === "chunk" ? file.code : file.source);
    for (const { imports, dynamicImports, moduleIds, fileName } of chunks) {
      // Files of the author, without packages and what the bundler adds itself.
      for (const id of moduleIds) if (!id.includes("node_modules") && !id.startsWith("\0")) sources.add(id);
      for (const name of [...imports, ...dynamicImports]) {
        if (names.has(name) || /^https?:/.test(name)) continue;
        messages.push(`${fileName} imports "${name}", which isn't installed or can't run in a browser`);
      }
    }
  } catch (error) {
    messages.push(error instanceof Error ? firstLines(error.message) : String(error));
  }

  const bundle = { files, messages: [...new Set(messages)] };
  if (messages.length === 0) last = { key, bundle, sources: await modificationTimes(sources) };
  return bundle;
}

// ----- Noticing changes

async function modificationTimes(files: Iterable<string>): Promise<Map<string, number>> {
  return new Map(await Promise.all([...files].map(async (file) => [file, await modified(file)] as const)));
}

async function isUnchanged(sources: Map<string, number>): Promise<boolean> {
  const now = await modificationTimes(sources.keys());
  return [...sources].every(([file, time]) => now.get(file) === time);
}

function modified(file: string): Promise<number> {
  return stat(file).then((info) => info.mtimeMs, () => 0);
}

/** Removes terminal colours and the long tail of a bundler message. */
function firstLines(message: string): string {
  return message.replace(/\u001b\[[\d;]*m/g, "").trim().split("\n").slice(0, 8).join("\n");
}
