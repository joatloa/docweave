import type { Signature, SymbolReference } from "docweave/plugin";
import { type GenericArgs, type Generics, type Item, type Path, type Type, kindOf } from "./rustdoc.js";

type Part = string | SymbolReference;
type Parts = Part[];

/** Finds where the item with an ID is documented. */
export type Refer = (id: number) => Omit<SymbolReference, "text"> | undefined;

/** Longer signatures have a line for each parameter. */
const MAX_LINE = 90;

/** Writes declarations as in Rust, in which the names of types are links. */
export class SignatureWriter {
  constructor(private readonly refer: Refer) {}

  /** Returns what an item looks like in code, without its parts. */
  declare(item: Item, name: string): Signature {
    const kind = kindOf(item);
    const inner = item.inner[kind];
    const isPublic = item.visibility === "public" ? "pub " : "";

    switch (kind) {
      case "function":
        return merge(this.declareFunction(inner, name, isPublic));
      case "struct":
        return merge([`${isPublic}struct ${name}`, ...this.params(inner.generics), ...(inner.kind.tuple ? this.tuple(inner.kind.tuple) : []), ...this.where(inner.generics)]);
      case "enum":
      case "union":
        return merge([`${isPublic}${kind} ${name}`, ...this.params(inner.generics), ...this.where(inner.generics)]);
      case "trait": {
        const words = `${isPublic}${inner.is_unsafe ? "unsafe " : ""}${inner.is_auto ? "auto " : ""}trait ${name}`;
        return merge([words, ...this.params(inner.generics), ...this.bounds(inner.bounds, ": "), ...this.where(inner.generics)]);
      }
      case "type_alias":
        return merge([`${isPublic}type ${name}`, ...this.params(inner.generics), ...this.where(inner.generics), " = ", ...this.type(inner.type)]);
      case "constant": {
        const { expr, value } = inner.const;
        const shown = value !== null && /^[\w.-]+$/.test(value) ? value.replace(/(?<=^-?\d[\d_.]*)[iuf](\d+|size)$/, "") : expr;
        return merge([`${isPublic}const ${name}: `, ...this.type(inner.type), ...(shown === "_" ? [] : [` = ${shown}`])]);
      }
      case "static":
        return merge([`${isPublic}static ${inner.is_mutable ? "mut " : ""}${name}: `, ...this.type(inner.type)]);
      case "macro":
        return [inner];
      case "proc_macro": {
        const helpers = inner.helpers.length > 0 ? `\n// Attributes: ${inner.helpers.map((helper: string) => `#[${helper}]`).join(", ")}` : "";
        return [`${inner.kind === "bang" ? `${name}!()` : inner.kind === "attr" ? `#[${name}]` : `#[derive(${name})]`}${helpers}`];
      }
      case "struct_field":
        return merge([`${isPublic}${name}: `, ...this.type(inner)]);
      case "assoc_type":
        return merge([`type ${name}`, ...this.params(inner.generics), ...this.bounds(inner.bounds, ": "), ...(inner.type ? [" = ", ...this.type(inner.type)] : []), ...this.where(inner.generics)]);
      case "assoc_const":
        return merge([`const ${name}: `, ...this.type(inner.type), ...(inner.value === null ? [] : [` = ${inner.value}`])]);
      case "impl": {
        const words = `${inner.is_unsafe ? "unsafe " : ""}impl`;
        const trait = inner.trait ? [inner.is_negative ? "!" : "", ...this.path(inner.trait), " for "] : [];
        return merge([words, ...this.params(inner.generics), " ", ...trait, ...this.type(inner.for), ...this.where(inner.generics)]);
      }
      default:
        return [name];
    }
  }

  /** A variant with what it holds, whose types are found with `field`. */
  declareVariant({ inner }: Item, name: string, field: (id: number) => Item | undefined): Signature {
    const { kind, discriminant } = inner.variant;
    const value = discriminant ? [` = ${discriminant.expr}`] : [];
    if (kind.tuple) return merge([name, ...this.tuple(kind.tuple, field), ...value]);
    if (!kind.struct) return merge([name, ...value]);
    const fields = (kind.struct.fields as number[]).flatMap((id) => {
      const item = field(id);
      return item ? [[`${item.name}: `, ...this.type(item.inner.struct_field)]] : [];
    });
    const rest = kind.struct.has_stripped_fields ? [[".."]] : [];
    return merge([name, " { ", ...join([...fields, ...rest], ", "), " }", ...value]);
  }

  /** Set before tuples are written, because their fields are items of their own. */
  field: (id: number) => Item | undefined = () => undefined;

  private tuple(ids: (number | null)[], field = this.field): Parts {
    const types = ids.map((id) => {
      const item = id === null ? undefined : field(id);
      return item ? [item.visibility === "public" ? "pub " : "", ...this.type(item.inner.struct_field)] : ["_"];
    });
    return ["(", ...join(types, ", "), ")"];
  }

  private declareFunction({ sig, generics, header }: any, name: string, isPublic: string): Parts {
    const abi = typeof header.abi === "string" ? header.abi : Object.keys(header.abi)[0];
    const words = [
      header.is_const && "const ",
      header.is_async && "async ",
      header.is_unsafe && "unsafe ",
      abi !== "Rust" && `extern "${abi}" `,
    ].filter(Boolean);
    const start = [`${isPublic}${words.join("")}fn ${name}`, ...this.params(generics)];
    const inputs = (sig.inputs as [string, Type][]).map(([input, type]) => this.input(input, type));
    if (sig.is_c_variadic) inputs.push(["..."]);
    const end = [...(sig.output === null ? [] : [" -> ", ...this.type(sig.output)]), ...this.where(generics)];

    const line = [...start, "(", ...join(inputs, ", "), ")", ...end];
    const [first = ""] = textOf(line).split("\n");
    if (first.length <= MAX_LINE || inputs.length === 0) return line;
    return [...start, "(\n    ", ...join(inputs, ",\n    "), ",\n)", ...end];
  }

  /** `self` is written in its short forms. */
  private input(name: string, type: Type): Parts {
    if (name !== "self") return [`${name}: `, ...this.type(type)];
    if (typeof type === "object" && type.generic === "Self") return ["self"];
    const { borrowed_ref: reference } = type as Record<string, any>;
    if (reference?.type.generic !== "Self") return ["self: ", ...this.type(type)];
    return [`&${reference.lifetime ? `${reference.lifetime} ` : ""}${reference.is_mutable ? "mut " : ""}self`];
  }

  // ----- Generics

  private params({ params }: Generics): Parts {
    const shown = params.filter(({ kind }) => !kind.type?.is_synthetic).map(({ name, kind }): Parts => {
      if (kind.lifetime) return [name, ...(kind.lifetime.outlives.length > 0 ? [`: ${kind.lifetime.outlives.join(" + ")}`] : [])];
      if (kind.const) return [`const ${name}: `, ...this.type(kind.const.type), ...(kind.const.default === null ? [] : [` = ${kind.const.default}`])];
      return [name, ...this.bounds(kind.type.bounds, ": "), ...(kind.type.default ? [" = ", ...this.type(kind.type.default)] : [])];
    });
    return shown.length === 0 ? [] : ["<", ...join(shown, ", "), ">"];
  }

  private where({ where_predicates }: Generics): Parts {
    const lines = where_predicates.map((predicate): Parts => {
      const { bound_predicate: bound, lifetime_predicate: lifetime, eq_predicate: equal } = predicate;
      if (bound) return [...this.forAll(bound.generic_params), ...this.type(bound.type), ...this.bounds(bound.bounds, ": ")];
      if (lifetime) return [`${lifetime.lifetime}: ${lifetime.outlives.join(" + ")}`];
      return [...this.type(equal.lhs), " = ", ...(equal.rhs.type ? this.type(equal.rhs.type) : [equal.rhs.constant.expr])];
    });
    return lines.length === 0 ? [] : ["\nwhere\n    ", ...join(lines, ",\n    "), ","];
  }

  private forAll(params: Generics["params"]): Parts {
    return params.length === 0 ? [] : [`for<${params.map(({ name }) => name).join(", ")}> `];
  }

  private bounds(bounds: Record<string, any>[], before: string): Parts {
    const parts = bounds.map(({ trait_bound: bound, outlives, use: captured }): Parts => {
      if (outlives !== undefined) return [outlives];
      if (captured) return [`use<${captured.map((item: any) => (typeof item === "string" ? item : Object.values(item)[0])).join(", ")}>`];
      const modifier = { maybe: "?", maybe_const: "~const " }[bound.modifier as string] ?? "";
      return [...this.forAll(bound.generic_params), modifier, ...this.path(bound.trait)];
    });
    return parts.length === 0 ? [] : [before, ...join(parts, " + ")];
  }

  // ----- Types

  private path({ path, id, args }: Path): Parts {
    // Macros write full paths, of which readers need only the name.
    const text = path.replace(/^\$crate::/, "").split("::").at(-1)!;
    const target = this.refer(id);
    return [target ? { text, ...target } : text, ...this.args(args)];
  }

  private args(args: GenericArgs | null): Parts {
    if (args === null) return [];
    if (typeof args === "string") return ["(..)"];
    if ("parenthesized" in args) {
      const { inputs, output } = args.parenthesized;
      return ["(", ...join(inputs.map((type) => this.type(type)), ", "), ")", ...(output === null ? [] : [" -> ", ...this.type(output)])];
    }
    const { args: given, constraints } = args.angle_bracketed;
    const parts = given.map((arg): Parts => {
      if (typeof arg === "string") return ["_"];
      if (arg.lifetime !== undefined) return [arg.lifetime];
      return arg.type !== undefined ? this.type(arg.type) : [arg.const.expr];
    });
    const named = constraints.map(({ name, args: own, binding }): Parts => {
      const start = [name, ...this.args(own)];
      if (binding.constraint) return [...start, ...this.bounds(binding.constraint, ": ")];
      return [...start, " = ", ...(binding.equality.type ? this.type(binding.equality.type) : [binding.equality.constant.expr])];
    });
    const all = [...parts, ...named];
    return all.length === 0 ? [] : ["<", ...join(all, ", "), ">"];
  }

  private type(type: Type): Parts {
    if (typeof type === "string") return ["_"];
    const [kind, value] = Object.entries(type)[0]!;
    switch (kind) {
      case "resolved_path":
        return this.path(value);
      case "generic":
      case "primitive":
        return [value === "never" ? "!" : value];
      case "tuple":
        return ["(", ...join(value.map((item: Type) => this.type(item)), ", "), value.length === 1 ? ",)" : ")"];
      case "slice":
        return ["[", ...this.type(value), "]"];
      case "array":
        return ["[", ...this.type(value.type), `; ${value.len}]`];
      case "pat":
        return this.type(value.type);
      case "impl_trait":
        return ["impl ", ...this.bounds(value, "")];
      case "dyn_trait": {
        const traits = value.traits.map((item: any) => [...this.forAll(item.generic_params), ...this.path(item.trait)]);
        return ["dyn ", ...join([...traits, ...(value.lifetime ? [[value.lifetime]] : [])], " + ")];
      }
      case "raw_pointer":
        return [`*${value.is_mutable ? "mut" : "const"} `, ...this.type(value.type)];
      case "borrowed_ref": {
        const inner = this.type(value.type);
        const isSum = textOf(inner).includes(" + ") && /^(dyn|impl) /.test(textOf(inner));
        return [`&${value.lifetime ? `${value.lifetime} ` : ""}${value.is_mutable ? "mut " : ""}`, ...(isSum ? ["(", ...inner, ")"] : inner)];
      }
      case "qualified_path": {
        const self = this.type(value.self_type);
        // `Self::Output` and `T::Item` are clear without the trait.
        const isShort = value.self_type.generic !== undefined || !value.trait;
        const start = isShort ? self : ["<", ...self, " as ", ...this.path(value.trait), ">"];
        return [...start, `::${value.name}`, ...this.args(value.args)];
      }
      case "function_pointer": {
        const { sig, generic_params: params, header } = value;
        const abi = typeof header.abi === "string" ? header.abi : Object.keys(header.abi)[0];
        const words = `${header.is_unsafe ? "unsafe " : ""}${abi === "Rust" ? "" : `extern "${abi}" `}fn(`;
        const inputs = sig.inputs.map(([, input]: [string, Type]) => this.type(input));
        return [...this.forAll(params), words, ...join(inputs, ", "), ")", ...(sig.output === null ? [] : [" -> ", ...this.type(sig.output)])];
      }
      default:
        return ["_"];
    }
  }
}

function join(items: Parts[], separator: string): Parts {
  return items.flatMap((item, index) => (index === 0 ? item : [separator, ...item]));
}

function textOf(parts: Parts): string {
  return parts.map((part) => (typeof part === "string" ? part : part.text)).join("");
}

/** Makes neighbouring texts one. */
function merge(parts: Parts): Signature {
  const merged: Parts = [];
  for (const part of parts) {
    const last = merged.at(-1);
    if (typeof part === "string" && typeof last === "string") merged[merged.length - 1] = last + part;
    else if (part !== "") merged.push(part);
  }
  return merged;
}
