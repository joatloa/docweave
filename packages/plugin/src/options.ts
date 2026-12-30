/** Describes one option of a block or plugin. Docweave checks values and reports mistakes. */
export type OptionSchema =
  | { kind: "text"; required?: boolean; values?: readonly string[] }
  /** A link. Unsafe kinds such as `javascript:` are refused. */
  | { kind: "url"; required?: boolean }
  /** An icon name, such as `book-open` or `brand:rust`. */
  | { kind: "icon"; required?: boolean }
  | { kind: "number"; required?: boolean }
  /** In Markdown, naming the option is enough: `<Price featured>`. */
  | { kind: "boolean"; required?: boolean }
  /** Texts. In Markdown they are separated by commas. */
  | { kind: "list"; required?: boolean };

export type OptionSchemas = Record<string, OptionSchema>;

type ValueOf<S extends OptionSchema> = S extends { kind: "number" }
  ? number
  : S extends { kind: "boolean" }
    ? boolean
    : S extends { kind: "list" }
      ? string[]
      : S extends { values: readonly (infer V)[] }
        ? V
        : string;

/** The checked values that match a set of schemas. */
export type OptionValues<S extends OptionSchemas> = {
  readonly [K in keyof S]: S[K] extends { required: true } ? ValueOf<S[K]> : ValueOf<S[K]> | undefined;
};
