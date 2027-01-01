import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import type { Crate } from "./rustdoc.js";

/** The versions of rustdoc's format that this adapter was tested with. It changes without notice. */
const FORMATS = [61];

export interface CargoOptions {
  features: string[] | undefined;
  toolchain: string | undefined;
  json: string | undefined;
}

/** What rustdoc says about a crate, and what Cargo knows about its package. */
export interface CrateSource {
  crate: Crate;
  /** The package's name, which can have hyphens where the crate has underscores. */
  name: string;
  folder: string;
  /** What the paths in `crate` start from. */
  workspace: string;
  extraSources: string[];
}

interface Metadata {
  target_directory: string;
  workspace_root: string;
  packages: {
    name: string;
    manifest_path: string;
    targets: { name: string; kind: string[] }[];
    metadata: { docs?: { rs?: { features?: string[]; "all-features"?: boolean; "no-default-features"?: boolean } } } | null;
  }[];
}

export async function runCargo(folder: string, { features, toolchain = "nightly", json }: CargoOptions): Promise<CrateSource> {
  if (json !== undefined) {
    const path = resolve(folder, json);
    const crate = await readCrate(path);
    return { crate, name: crate.index[crate.root]!.name!, folder, workspace: folder, extraSources: [path] };
  }

  if (!/^[\w.-]+$/.test(toolchain)) throw new Error(`"${toolchain}" is not the name of a Rust toolchain`);
  const manifest = join(folder, "Cargo.toml");
  const metadata = JSON.parse(await cargo(["metadata", "--format-version", "1", "--no-deps", "--manifest-path", manifest], toolchain)) as Metadata;

  const isSame = (path: string) => resolve(path).toLowerCase() === resolve(manifest).toLowerCase();
  const found = metadata.packages.find(({ manifest_path }) => isSame(manifest_path));
  if (!found) throw new Error(`${manifest} is a workspace. Set "folder" to one of its crates`);
  const library = found.targets.find(({ kind }) => kind.some((name) => /^(lib|rlib|dylib|cdylib|staticlib|proc-macro)$/.test(name)));
  if (!library) throw new Error(`The crate "${found.name}" has no library, so it has no API`);

  // ----- The same features that docs.rs would show
  const settings = found.metadata?.docs?.rs ?? {};
  const chosen = features ?? settings.features ?? [];
  const flags = [
    ...(features === undefined && settings["all-features"] ? ["--all-features"] : []),
    ...(features === undefined && settings["no-default-features"] ? ["--no-default-features"] : []),
    ...(chosen.length > 0 ? ["--features", chosen.join(",")] : []),
  ];
  const rustdoc = ["-Zunstable-options", "--output-format", "json", "--document-hidden-items", "--cap-lints", "allow"];
  // A folder of its own, because Cargo deletes the author's own `target/doc` when the format changes.
  const target = join(metadata.target_directory, "docweave");
  await cargo([`+${toolchain}`, "rustdoc", "--lib", "--manifest-path", manifest, "--target-dir", target, ...flags, "--", ...rustdoc], toolchain);

  const crate = await readCrate(join(target, "doc", `${library.name.replaceAll("-", "_")}.json`));
  return { crate, name: found.name, folder, workspace: metadata.workspace_root, extraSources: [manifest] };
}

async function readCrate(path: string): Promise<Crate> {
  const text = await readFile(path, "utf8").catch(() => {
    throw new Error(`There is no rustdoc file at ${path}`);
  });
  const crate = JSON.parse(text) as Crate;
  if (!FORMATS.includes(crate.format_version)) {
    const isNewer = crate.format_version > Math.max(...FORMATS);
    const advice = isNewer ? 'Update docweave-rust, or set "toolchain" to an older nightly' : "Use a newer nightly toolchain";
    throw new Error(`This Rust writes version ${crate.format_version} of rustdoc's format, and docweave-rust reads ${FORMATS.join(", ")}. ${advice}`);
  }
  return crate;
}

async function cargo(args: string[], toolchain: string): Promise<string> {
  try {
    const { stdout } = await promisify(execFile)("cargo", args, {
      maxBuffer: 1 << 28,
      windowsHide: true,
      // Otherwise rustup would download a missing toolchain without being asked.
      env: { ...process.env, RUSTUP_AUTO_INSTALL: "0" },
    });
    return stdout;
  } catch (error) {
    const { code, stderr = "", message } = error as NodeJS.ErrnoException & { stderr?: string };
    if (code === "ENOENT") throw new Error("Cargo isn't installed. Get Rust from https://rustup.rs");
    const missing = /toolchain '([^']*)' is not installed/.exec(stderr)?.[1];
    if (missing !== undefined || /no such command: `\+/.test(stderr)) {
      const needed = args[0] === `+${toolchain}` ? toolchain : (missing ?? toolchain);
      throw new Error(`The API of a Rust crate is read with the "${needed}" toolchain. Run: rustup toolchain install ${needed}`);
    }
    // The lines from the first error on. Before them is only progress.
    const lines = stderr.trim().split("\n");
    const first = lines.findIndex((line) => /^error/.test(line));
    throw new Error(`Cargo couldn't read the crate. ${lines.slice(Math.max(first, 0), Math.max(first, 0) + 8).join("\n") || message}`);
  }
}
