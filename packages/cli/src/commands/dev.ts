import { type FSWatcher, createReadStream, watch } from "node:fs";
import type { AddressInfo } from "node:net";
import { type Server, type ServerResponse, createServer } from "node:http";
import { dirname, extname, resolve } from "node:path";
import type { Problem } from "@docweave/core";
import { type OutputFile, generate } from "../output/generate.js";
import { isLocalPlugin } from "../plugins/load-plugins.js";
import { loadProject } from "../project.js";
import { formatProblem, printProblems } from "./report.js";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const EVENTS = "/_docweave/events";
const RELOAD = `<script>new EventSource("${EVENTS}").onmessage=()=>location.reload()</script>\n`;

export interface DevServer {
  server: Server;
  close(): void;
}

/** Serves the site from memory and rebuilds it when a source file changes. */
export async function createDevServer(root: string): Promise<DevServer> {
  let files = new Map<string, OutputFile>();
  const listeners = new Set<ServerResponse>();
  let timer: NodeJS.Timeout | undefined;
  let revision = 0;

  async function rebuild(): Promise<string> {
    const project = await loadProject(root, { revision });
    // Authors see internal and private pages here, so they can work on them.
    const result = await generate(project, { isIncluded: () => true });
    const footer = (result.problems.length > 0 ? problemList(result.problems) : "") + RELOAD;
    files = new Map(
      [...result.files].map(([path, file]) => [
        path,
        typeof file === "string" && path.endsWith(".html") ? file.replace(/<\/body>(?![\s\S]*<\/body>)/, () => `${footer}</body>`) : file,
      ]),
    );
    watchPlugins(project.config.plugins.map(({ use }) => use).filter(isLocalPlugin));
    printProblems(result.problems);
    return project.docsFolder;
  }

  // The files beside a local plugin, such as its CSS, are part of it.
  const pluginWatchers = new Map<string, FSWatcher>();
  function watchPlugins(plugins: string[]): void {
    const folders = new Set(plugins.map((file) => dirname(resolve(root, file))));
    for (const folder of folders) {
      if (pluginWatchers.has(folder)) continue;
      try {
        // Not the whole project, which can hold thousands of unrelated files.
        const recursive = folder !== resolve(root);
        pluginWatchers.set(
          folder,
          watch(folder, { recursive }, () => {
            revision++;
            schedule();
          }),
        );
      } catch {
        // The folder doesn't exist yet. The missing plugin is already reported.
      }
    }
  }

  let queue = rebuild();
  const docsFolder = await queue;

  function schedule(): void {
    // Saving one file often causes several events.
    clearTimeout(timer);
    timer = setTimeout(() => {
      queue = queue.then(rebuild).catch((error: unknown) => {
        console.error(error instanceof Error ? error.message : error);
        return docsFolder;
      });
      void queue.then(() => listeners.forEach((response) => response.write("data: reload\n\n")));
    }, 60);
  }
  const watchers = [
    watch(docsFolder, { recursive: true }, schedule),
    watch(root, (_, name) => {
      if (name === "docweave.yaml") schedule();
    }),
  ];

  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    if (pathname === EVENTS) {
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }).write("\n");
      listeners.add(response);
      response.on("close", () => listeners.delete(response));
      return;
    }
    let path: string;
    try {
      path = decodeURIComponent(pathname).slice(1);
    } catch {
      response.writeHead(400).end("Bad address");
      return;
    }
    if (path !== "" && !path.endsWith("/") && files.has(`${path}/index.html`)) {
      response.writeHead(302, { Location: `${pathname}/` }).end();
      return;
    }
    // Only generated files are served, so nothing else on the computer can be reached.
    if (path === "" || path.endsWith("/")) path += "index.html";
    const isFound = files.has(path);
    if (!isFound) path = "404.html";
    const body = files.get(path) ?? "Not found";
    const type = TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
    response.writeHead(isFound ? 200 : 404, { "Content-Type": type, "Cache-Control": "no-store" });
    if (typeof body === "string" || body instanceof Uint8Array) response.end(body);
    else createReadStream(body.copyFrom).on("error", () => response.destroy()).pipe(response);
  });

  return {
    server,
    close() {
      clearTimeout(timer);
      [...watchers, ...pluginWatchers.values()].forEach((watcher) => watcher.close());
      listeners.forEach((response) => response.end());
      server.close();
    },
  };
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

function problemList(problems: Problem[]): string {
  const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const items = [...new Set(problems.map(formatProblem))].map((line) => `<li>${escape(line)}</li>`);
  return `<aside class="dw-problems"><strong>Fix before publishing</strong><ul>${items.join("")}</ul></aside>\n`;
}
