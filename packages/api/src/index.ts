/**
 * The API reference, from what a language's tools say to finished pages.
 *
 *   ApiPackage            what an adapter read
 *     │  planReference    checks it, and gives every symbol its page
 *     ▼
 *   Reference             the same for every build
 *     │  settle           leaves out what an audience may not see, and fills the pages
 *     ▼
 *   SettledReference      finds symbols by name, for links
 *
 * A site without an API reference never loads this package.
 */
export { referenceBlocks } from "./blocks.js";
export { type PackageSource, type Reference, planReference } from "./plan.js";
export { type SettledReference, settleReference } from "./settle.js";
