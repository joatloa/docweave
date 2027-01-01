import { type FSWatcher, existsSync, watch } from "node:fs";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { basename, dirname, resolve } from "node:path";
import type { Problem } from "@docweave/core";
import { html, raw } from "@docweave/plugin";
import { generateSite } from "../output/generate.js";
import type { OutputFiles } from "../output/write.js";
import { isLocalPlugin } from "../plugins/load-plugins.js";
import { type Project, loadProject } from "../project.js";
import { EVENTS, createSiteServer } from "./dev-server.js";
import { formatProblem, printProblems } from "./report.js";

const RELOAD = raw(`<script>new EventSource("${EVENTS}").onmessage=()=>location.reload()</script>`);

export interface DevServer {
  server: Server;
  close(): void;
}

export async function dev(root: string, port: number): Promise<number> {
  const { server, close } = await createDevServer(root);
  return new Promise((resolve) => {
    server.on("error", (error) => {
      console.error(`Couldn't start the server: ${error.message}`);
      close();
      resolve(1);
    });
    // Local only: other machines on the network can't reach it.
    server.listen(port, "127.0.0.1", () => {
      // With port 0 the system chooses a free one.
      const { port: chosen } = server.address() as AddressInfo;
      console.log(`http://localhost:${chosen} updates as you edit. Press Ctrl+C to stop.`);
    });
  });
}

/** Serves a preview of the public site from memory, and rebuilds it when a source file changes. */
export async function createDevServer(root: string): Promise<DevServer> {
  // ----- Building
  let files: OutputFiles = new Map();
  /** Goes up when a plugin may have changed, so that Node loads it again. */
  let revision = 0;

  async function rebuild(): Promise<Project> {
    const project = await loadProject(root, { revision });
    const generated = await generateSite(project, { audience: "public", isPreview: true });
    files = withPreviewTools(generated.files, generated.problems);
    watchPlugins(project);
    watchPackages(project);
    printProblems(generated.problems);
    return project;
  }

  // ----- Rebuilding, one at a time
  let timer: NodeJS.Timeout | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  function scheduleRebuild(): void {
    // Saving one file often causes several events.
    clearTimeout(timer);
    timer = setTimeout(() => {
      queue = queue
        .then(rebuild)
        .catch((error: unknown) => console.error(error instanceof Error ? error.message : error))
        .then(() => site.reload());
    }, 60);
  }

  // ----- Watching
  /** By folder. */
  const pluginWatchers = new Map<string, FSWatcher>();
  const packageWatchers = new Map<string, FSWatcher>();

  /** The files beside a local plugin, such as its CSS, are part of it. */
  function watchPlugins({ config }: Project): void {
    const plugins = config.plugins.filter(({ use }) => isLocalPlugin(use));
    for (const folder of new Set(plugins.map(({ use }) => dirname(resolve(root, use))))) {
      if (pluginWatchers.has(folder)) continue;
      // Not the whole project, which can hold thousands of unrelated files.
      const recursive = folder !== resolve(root);
      try {
        const watcher = watch(folder, { recursive }, () => {
          revision++;
          scheduleRebuild();
        });
        pluginWatchers.set(folder, watcher);
      } catch {
        // The folder doesn't exist yet. The missing plugin is already reported.
      }
    }
  }

  /** Code that an API reference is made from. */
  function watchPackages({ reference }: Project): void {
    const files = reference?.packages.flatMap(({ source }) => source.data.sources) ?? [];
    for (const folder of new Set(files.map((file) => dirname(file)))) {
      if (packageWatchers.has(folder) || !existsSync(folder)) continue;
      const names = new Set(files.filter((file) => dirname(file) === folder).map((file) => basename(file)));
      // Other files here can change all the time, such as those that a build writes.
      packageWatchers.set(folder, watch(folder, (_, name) => void (name !== null && names.has(name) && scheduleRebuild())));
    }
  }

  // ----- Starting
  const site = createSiteServer((path) => files.get(path));
  const { docsFolders, configFolders } = await rebuild();
  const watchers = [
    ...docsFolders.filter((folder) => existsSync(folder)).map((folder) => watch(folder, { recursive: true }, scheduleRebuild)),
    ...configFolders.filter((folder) => existsSync(folder)).map((folder) =>
      watch(folder, (_, name) => {
        if (name === "docweave.yaml") scheduleRebuild();
      }),
    ),
  ];

  return {
    server: site.server,
    close() {
      clearTimeout(timer);
      for (const watcher of [...watchers, ...pluginWatchers.values(), ...packageWatchers.values()]) watcher.close();
      site.close();
    },
  };
}

/** Adds the list of mistakes and the script that reloads the page to the end of every page. */
function withPreviewTools(files: OutputFiles, problems: readonly Problem[]): OutputFiles {
  const lines = [...new Set(problems.map(formatProblem))];
  const items = lines.map((line) => html`<li>${line}</li>`);
  const list = html`<aside class="dw-problems"><strong>Fix before publishing</strong><ul>${items}</ul></aside>\n`;
  const tools = `${lines.length > 0 ? list : ""}${RELOAD}\n`;

  return new Map(
    [...files].map(([path, file]) => {
      if (typeof file !== "string" || !path.endsWith(".html")) return [path, file];
      const end = file.lastIndexOf("</body>");
      return [path, end === -1 ? file : `${file.slice(0, end)}${tools}${file.slice(end)}`];
    }),
  );
}
