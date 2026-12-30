import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Problem } from "@docweave/core";
import type { FileUrl } from "@docweave/plugin";
import { bundleClients } from "./bundle.js";
import type { OutputFile } from "./generate.js";

/** Collects the CSS, scripts and other files that plugins need in the output. */
export class PluginFiles {
  private readonly files = new Map<string, { plugin: string; source: string; isClient: boolean }>();
  private readonly problems: Problem[] = [];

  /** Adds browser code, which is bundled. Returns where the result will be. */
  addClient(plugin: string, file: FileUrl): string {
    return this.add(plugin, file, true);
  }

  /** Returns where the file will be, inside `_docweave`. */
  add(plugin: string, file: FileUrl, isClient = false): string {
    let source: string;
    try {
      source = fileURLToPath(file.href);
    } catch {
      this.report(plugin, 'files must be written as new URL("./file.css", import.meta.url)');
      return "";
    }
    let name = source.slice(Math.max(source.lastIndexOf("/"), source.lastIndexOf("\\")) + 1);
    if (isClient) name = name.replace(/\.[cm]?[jt]sx?$/, "") + ".js";
    const path = `plugins/${plugin.replace(/^@/, "").replace("/", "-")}/${name}`;
    const existing = this.files.get(path);
    if (existing && existing.source !== source) this.report(plugin, `two files are called ${name}`);
    this.files.set(path, { plugin, source, isClient });
    return path;
  }

  async write(files: Map<string, OutputFile>): Promise<Problem[]> {
    const clients = new Map<string, string>();
    for (const [path, { plugin, source, isClient }] of this.files) {
      if (!(await stat(source).then((info) => info.isFile(), () => false))) {
        this.report(plugin, `there is no file at ${source}`);
      } else if (isClient) {
        clients.set(path, source);
      } else if (path.endsWith(".css")) {
        // The layer puts plugins over the default theme and under the author's own CSS.
        files.set(`_docweave/${path}`, `@layer docweave-plugins {\n${await readFile(source, "utf8")}\n}\n`);
      } else {
        files.set(`_docweave/${path}`, { copyFrom: source });
      }
    }
    const bundle = await bundleClients(clients);
    for (const [path, contents] of bundle.files) files.set(`_docweave/${path}`, contents);
    for (const message of bundle.messages) this.problems.push({ file: "docweave.yaml", message: `Browser code of plugins: ${message}` });
    return this.problems;
  }

  private report(plugin: string, message: string): void {
    this.problems.push({ file: "docweave.yaml", message: `Plugin "${plugin}": ${message}` });
  }
}
