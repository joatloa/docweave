// Runs inside Node's module loader. It does three things:
// - "docweave/plugin" always means this copy of Docweave, even under npx, where the project has none.
// - "docweave-project:" finds a package the way the project's own files would.
// - Files imported by a local plugin get its "?v=" too, so `dev` can load all of them again.
let pluginUrl;

export function initialize(data) {
  pluginUrl = data.pluginUrl;
}

export function resolve(specifier, context, nextResolve) {
  if (specifier === "docweave/plugin") return { url: pluginUrl, shortCircuit: true };
  if (specifier.startsWith("docweave-project:")) {
    const { searchParams } = new URL(specifier);
    return nextResolve(searchParams.get("use"), { ...context, parentURL: searchParams.get("from") });
  }
  const version = /^file:.*(\?v=[^&#]+)$/.exec(context.parentURL ?? "")?.[1];
  const result = nextResolve(specifier, context);
  if (version === undefined) return result;
  const addVersion = (found) =>
    /^file:[^?]*$/.test(found.url) && !found.url.includes("/node_modules/") ? { ...found, url: found.url + version } : found;
  return result instanceof Promise ? result.then(addVersion) : addVersion(result);
}
