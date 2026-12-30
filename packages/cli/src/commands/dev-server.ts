import { createReadStream } from "node:fs";
import { type Server, type ServerResponse, createServer } from "node:http";
import { extname } from "node:path";
import type { OutputFile } from "../output/write.js";

/** The address where pages wait to be told that they changed. */
export const EVENTS = "/_docweave/events";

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

export interface SiteServer {
  server: Server;
  /** Tells every open page to load again. */
  reload(): void;
  close(): void;
}

/** Serves files as a static host would. Only what `getFile` knows can be reached, and nothing else on the computer. */
export function createSiteServer(getFile: (path: string) => OutputFile | undefined): SiteServer {
  const listeners = new Set<ServerResponse>();

  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    if (pathname === EVENTS) {
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }).write("\n");
      listeners.add(response);
      response.on("close", () => listeners.delete(response));
      return;
    }

    const path = decodePath(pathname);
    if (path === undefined) {
      response.writeHead(400).end("Bad address");
      return;
    }

    const isFolder = path === "" || path.endsWith("/");
    if (!isFolder && getFile(`${path}/index.html`) !== undefined) {
      response.writeHead(302, { Location: `${pathname}/` }).end();
      return;
    }

    const filePath = isFolder ? `${path}index.html` : path;
    const file = getFile(filePath);
    if (file === undefined) send(response, 404, "404.html", getFile("404.html") ?? "Not found");
    else send(response, 200, filePath, file);
  });

  return {
    server,
    reload: () => listeners.forEach((response) => response.write("data: reload\n\n")),
    close() {
      listeners.forEach((response) => response.end());
      server.close();
    },
  };
}

function decodePath(pathname: string): string | undefined {
  try {
    return decodeURIComponent(pathname).slice(1);
  } catch {
    return undefined;
  }
}

function send(response: ServerResponse, status: number, path: string, file: OutputFile): void {
  const type = TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
  response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  if (typeof file === "string" || file instanceof Uint8Array) response.end(file);
  else createReadStream(file.copyFrom).on("error", () => response.destroy()).pipe(response);
}
