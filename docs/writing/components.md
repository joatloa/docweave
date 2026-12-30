---
description: Tags for callouts, tabs, cards, steps and examples.
icon: blocks
---

Components are tags you can use between paragraphs. They look like MDX, but there are no imports and no code: options are always `name="value"`.

## Callout

`type` is `info`, `warning`, `danger` or `success`. `title` is optional.

<Callout type="warning" title="Before you upgrade">
Read the changelog first.
</Callout>

```md
<Callout type="warning" title="Before you upgrade">
Read the changelog first.
</Callout>
```

## Tabs

<Tabs>
  <Tab title="npm">

  ```bash
  npm install my-library
  ```

  </Tab>
  <Tab title="Cargo">

  ```bash
  cargo add my-library
  ```

  </Tab>
</Tabs>

````md
<Tabs>
  <Tab title="npm">

  ```bash
  npm install my-library
  ```

  </Tab>
  <Tab title="Cargo">

  ```bash
  cargo add my-library
  ```

  </Tab>
</Tabs>
````

## Cards

`href` makes the whole card a link, and `icon` adds an [icon](../reference/docweave-file.md#icons). Both are optional.

<Cards>
  <Card title="Pages" icon="file-text" href="./pages.md">How to write a page.</Card>
  <Card title="YAML and JSON" icon="braces" href="./data-pages.md">The same components as data.</Card>
</Cards>

```md
<Cards>
  <Card title="Pages" icon="file-text" href="./pages.md">How to write a page.</Card>
  <Card title="YAML and JSON" icon="braces" href="./data-pages.md">The same components as data.</Card>
</Cards>
```

## Steps

<Steps>
  <Step title="Install">Add the package.</Step>
  <Step title="Import">Use it in your code.</Step>
</Steps>

```md
<Steps>
  <Step title="Install">Add the package.</Step>
  <Step title="Import">Use it in your code.</Step>
</Steps>
```

## Button

`variant` is `primary` or `secondary`.

<Button label="Get started" href="../getting-started/installation.md" />

```md
<Button label="Get started" href="../getting-started/installation.md" />
```

## Code blocks

Code is coloured by the language after the three backticks. Add `title` to show a file name:

```rust title="src/main.rs"
fn main() {
    println!("Hello");
}
```

````md
```rust title="src/main.rs"
fn main() {
    println!("Hello");
}
```
````

## Example

An example shows code along with what it does. Text describes it, code blocks are its files, and a code block marked `output` is what it prints. Every part is optional.

<Example title="Greet someone" symbols="greet">

Pass a name to get a greeting.

```ts title="greet.ts"
console.log(greet("Ada"));
```

```output
Hello, Ada!
```

</Example>

````md
<Example title="Greet someone" symbols="greet">

Pass a name to get a greeting.

```ts title="greet.ts"
console.log(greet("Ada"));
```

```output
Hello, Ada!
```

</Example>
````

`symbols` names the parts of your API that it uses. `playground` adds a link to a place where readers can run it, such as a StackBlitz or Replit project.

## Rules

- An opening tag starts its own line, or follows another tag. In a sentence, text like Vec<String> is left alone.
- Tags inside code are left alone.
- A mistake, such as a misspelled tag, stops the build and shows its line number.
