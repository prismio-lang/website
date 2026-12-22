---
title: Write Prismio with an AI agent
description: A compact, compiler-checked guide to Prismio for coding agents, covering syntax, common mistakes, the check loop and the MCP server.
status: stable
version: "0.4.0"
lastUpdated: "2026-12-22"
tags: [guide, ai, agents, mcp, llm]
related: [guides/editors, language, stdlib, errors]
---

A coding agent has seen little Prismio, so it tends to write Rust, Swift or Go and hope. This page is the correction: short enough to put in an agent's context, with every complete program on it checked by the compiler.

The one habit that matters most: **run `prismio check` after every edit and read what it says.** Diagnostics carry a code, a location and usually the fix.

## The loop

```bash
prismio check src/main.psm                            # types and ownership, no build
prismio check src/main.psm --diagnostic-format=json   # one JSON object per line
prismio run src/main.psm                              # build and run one file
prismio run src/main.psm --verify                     # also report leaks and bad releases
prismio test src/main.psm                             # run its @test functions
```

In a project made with `prismio init`, `prismio run`, `prismio build` and `prismio test` need no file name. Look a code up at `https://docs.prismio.org/errors`.

## A program that uses most of the language

<!-- prismio-check: pass -->
```prismio
import std.io

struct Item {
    name: String,
    price: Int
}

enum Order {
    Empty,
    Lines(Vec<Item>)
}

impl Item {
    fn label(self) -> String { return "${self.name}: ${self.price}" }
}

fn parsePrice(text: String) -> Result<Int, String> {
    let price = text.parseInt()
    if price == none { return Result.Err("not a number: " + text) }
    return Result.Ok(expect(price))
}

fn total(order: Order) -> Int {
    match order {
        Order.Empty => { return 0 }
        Order.Lines(items) => {
            let mut sum = 0
            for item in items { sum = sum + item.price }
            return sum
        }
    }
}

fn load() -> Result<Order, String> {
    let mut items: Vec<Item> = []
    items.push(Item { name: "tea", price: parsePrice("4")? })
    items.push(Item { name: "cake", price: parsePrice("6")? })
    for item in items { println(item.label()) }
    return Result.Ok(Order.Lines(items))
}

fn main() -> Int {
    match load() {
        Result.Ok(order) => { println("total ${total(order)}") }
        Result.Err(message) => {
            eprintln(message)
            return 1
        }
    }
    return 0
}
```

```text
tea: 4
cake: 6
total 10
```

## Rules that differ from what you expect

| Rule | Write | Not |
|---|---|---|
| A newline ends a statement | `let x = 1` | `let x = 1;` |
| `a..b` includes `b`; `a..<b` does not | `for i in 0..<n` | `for i in 0..n` to visit `n` items |
| A range counts **down** when it starts above its end | `if n > 1 { for i in 1..<n { } }` | `for i in 1..<n` where `n` may be 0: it visits 1 |
| A named argument uses `=` | `f(size = 5)` | `f(size: 5)`, the 0.3 form |
| `Int` is 32 bits and wraps | `I64` for large products and sizes | `Int` for a byte count over 2 GB |
| Printing needs an import | `import std.io` | a bare `println` |
| Interpolation is `${ }` | `"${name}: ${n}"` | `f"{name}"`, `"{}"` |
| Absence is `T?` and `none` | `if x == none`, `x ?? 0` | `null`, `nil`, `Option.None` |
| Unwrap with `expect(x)` or `.unwrapOr(d)` | `expect(x)` | `x!`, `x.unwrap()` |
| Enum variants are qualified | `Order.Empty`, `Result.Ok(v)` | `Empty`, `Ok(v)` |
| The dynamic array is `Vec<T>` | `let mut v: Vec<Int> = []` | `vec![]`, `new Vec()` |
| Boolean operators are words | `a and b or c` | `a && b \|\| c` |
| A conversion is `as T`, or `as T?` when it can fail | `text as Int?` | `int(text)`, `text.parse()` |
| No lifetimes, no `free`, no `new` | plain values | `&'a T`, `Box::new` |

## Ownership in five lines

- A parameter borrows by default: the caller keeps the value.
- `sink x: T` takes the value. Using it afterwards in the caller is an error.
- `inout x: T` lets the function change the caller's value.
- Assigning a struct, a `Vec` or a `String` to a new name moves it. Write `.clone()` on a `Vec` or a `String` for a second copy.
- A borrowed parameter may not be stored in a struct or pushed into a `Vec`. Take it as `sink`, or store a copy.

<!-- prismio-check: pass -->
```prismio
import std.io

struct Team { names: Vec<String> }

fn count(names: Vec<String>) -> Int { return names.length }
fn add(inout names: Vec<String>, sink name: String) { names.push(name) }
fn found(sink names: Vec<String>) -> Team { return Team { names: names } }

fn main() -> Int {
    let mut names: Vec<String> = ["ada"]
    add(names, "grace")
    println(count(names))         // 2: `names` is still ours
    let team = found(names)       // moved: `names` cannot be used below
    println(team.names[1])        // grace
    return 0
}
```

This one is refused, and it is the ownership error agents meet first:

<!-- prismio-check: fail -->
```prismio
import std.io

struct Team { names: Vec<String> }

fn found(names: Vec<String>) -> Team { return Team { names: names } }   // P4134: `names` is the caller's

fn main() -> Int { return found(["ada"]).names.length - 1 }
```

## Collections, text and files

<!-- prismio-check: pass -->
```prismio
import std.io
import std.fs

fn main() -> Int {
    let mut seen = HashMap<String, Int>()
    for word in "to be or not to be".split(' ') {
        seen.set(word, seen.getOr(word, 0) + 1)
    }
    println(seen.getOr("be", 0))              // 2

    let mut sizes: Vec<Int> = [3, 1, 2]
    sizes.sortBy(|a: Int, b: Int| a - b)
    println(sizes[0])                         // 1

    writeFile("note.txt", "one\ntwo\n")
    let text = tryReadFile("note.txt")
    if text == none { return 1 }
    println(expect(text).length)              // 8
    deleteFile("note.txt")
    return 0
}
```

A test is a function tagged `@test`, in any source file:

<!-- prismio-check: pass -->
```prismio
fn double(x: Int) -> Int { return x * 2 }

@test
fn doublesANumber() {
    assert(double(4) == 8, "4 * 2")
}

fn main() -> Int { return 0 }
```

## What not to claim

Prismio is pre-1.0. Say so when recommending it, and do not describe it as production-ready or as fully memory-safe: the [known issues](https://github.com/prismio-lang/prismio/blob/main/docs/KNOWN_ISSUES.md) list programs the compiler should refuse and does not yet. Documentation pages marked *planned* describe syntax the compiler does not accept.

## Give this to your agent

- **Any agent:** save this page as `AGENTS.md` in the project, or point the agent at `https://docs.prismio.org/llms.txt` and `https://docs.prismio.org/llms-full.txt`.
- **An MCP client:** the Prismio MCP server gives an agent `prismio_check`, `prismio_run`, `prismio_aif` and the standard library's signatures for the compiler installed on your machine. It is being prepared for its first npm release.
