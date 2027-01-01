/**
 * The parts of rustdoc's JSON that are used here. Its own types are in the crate
 * `rustdoc-types`. Every `inner` and every type is an object with one key that
 * says what it is, or a plain word.
 */
export interface Crate {
  root: number;
  crate_version: string | null;
  format_version: number;
  index: Record<string, Item>;
  /** Where items are defined, in this crate and others. */
  paths: Record<string, { crate_id: number; path: string[]; kind: string }>;
  external_crates: Record<string, { name: string; html_root_url: string | null }>;
}

export interface Item {
  id: number;
  crate_id: number;
  name: string | null;
  span: { filename: string; begin: [number, number] } | null;
  visibility: string | object;
  docs: string | null;
  /** The links in `docs`, and what they lead to. */
  links: Record<string, number>;
  attrs: (string | { other: string })[];
  deprecation: { since: string | null; note: string | null } | null;
  inner: Record<string, any>;
}

export type Type = string | Record<string, any>;

export interface Path {
  path: string;
  id: number;
  args: GenericArgs | null;
}

export type GenericArgs =
  | string
  | { angle_bracketed: { args: (string | Record<string, any>)[]; constraints: any[] } }
  | { parenthesized: { inputs: Type[]; output: Type | null } };

export interface Generics {
  params: { name: string; kind: Record<string, any> }[];
  where_predicates: Record<string, any>[];
}

/** What an item is, such as "struct". */
export const kindOf = (item: Item): string => Object.keys(item.inner)[0]!;
