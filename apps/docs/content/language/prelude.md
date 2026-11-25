---
title: What needs no import
description: Strings, vectors, maps, optionals, tuples and the core traits are part of the language; a program imports only the library's capabilities.
status: stable
version: "0.3.0"
lastUpdated: "2026-11-25"
tags: [modules, imports, prelude, name-resolution]
related: [language/modules, stdlib, stdlib/vec, stdlib/map, stdlib/option, language/traits]
---

What the language's own syntax uses is never imported. Everything else is one
[`import std.<domain>`](/stdlib).

<!-- prismio-check: pass -->
```prismio
import std.io

fn find(x: Int) -> Int? {
    if (x > 0) { return x }
    return none
}

fn main() -> Int {
    let mut v: Vec<Int> = [3, 1, 2]
    v.sort()
    println(v[0])
    let ages = { "ada": 36 }
    println("ada is ${ages.getOr("ada", 0)}")
    println(find(0) ?? 5)
    return 0
}
```

```text
1
ada is 36
5
```

The one import is for printing. The rest is the language:

- `String`, its operators and methods, `${}` interpolation, and grapheme clusters, display width and
  normalization ([Unicode](/stdlib/unicode));
- [`Vec`](/stdlib/vec), [`HashMap` and `HashSet`](/stdlib/map), with their literals and methods;
- [`T?`, `??` and `Result`](/stdlib/option), and tuples;
- `Eq`, `Ord`, `Copy`, `Key`, `Default`, `Iterator` and [`Display`](/stdlib/fmt#display).

## Your names win

A name your program declares is never replaced by the library's:

- your own function or type of the same name is the one meant;
- a library module that would bring in a type or trait you declare is not read, so your declaration
  stays yours;
- your own *method* does not hide a library method of the same name, because a method answers only for
  its own receiver.

## It costs nothing you do not use

A library module is read only when a file names something it declares. A program that names none of
the above builds as if it did not exist. The same holds for an import: `import std.io` reads the parts
of `std.io` the file uses, so a program that only prints does not carry the input code.
