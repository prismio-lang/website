---
title: Formatting
description: The Display trait that gives a type its text, and the text and printing of wide integers and of F16, F32, BF16 and F128. No import beyond std.io.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [standard-library, display, print, trait, optional, floats, arbitrary-width]
related: [stdlib/io, stdlib/option, stdlib/term, language/traits, language/types, language/conversions]
---

A value prints, and interpolates, through its text. Neither needs an import of its own: `Display` is part
of the language, and printing comes with [`std.io`](/stdlib/io).

## Display

`Display` is the trait for a value's text. `print`, `println`, `eprint` and `eprintln` accept **anything that implements it**: your own types, and a call that mixes them with numbers, strings, `Bool`, `Char` and optionals.

```text
trait Display {
    fn show(self) -> String
}
```

`show` returns a `String` rather than writing to a stream, because the text is wanted as often as the printing is: in an error message, a map key, a joined line.

### Printing your own type

Write `impl Display for MyType` beside the type, and the type prints:

<!-- prismio-check: pass -->
```prismio
import std.io

struct Version {
    major: Int,
    minor: Int
}

impl Display for Version {
    fn show(self) -> String {
        return self.major.show().concat(".", self.minor.show())
    }
}

fn main() -> Int {
    let v = Version { major: 1, minor: 4 }
    println(v)              // 1.4
    println("version:", v)  // version: 1.4
    return 0
}
```

The multi-argument form goes through the same overloads, and a type that is not covered here needs no change to this module: the `impl` lives with your type.

### Printing an optional

An optional shows its value, or `none`. That is every scalar `T?` such as an `Int?`, and a `String?`:

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    let found: String? = "ada"
    let missing: String? = none
    let age: Int? = 36
    let nickname: String? = none

    println(found)             // ada
    println("name:", missing)  // name: none
    println("age:", age)       // age: 36
    println("nickname:", nickname)  // nickname: none
    return 0
}
```

That is what `readLine()` returns, so `println(readLine())` works and shows `none` at the end of input. To use the value rather than print it, take it out first: `x ?? fallback`, `expect(x)`, or a comparison with `none`; see [Optionals](/language/optionals).

### What implements `Display`

| Type | Shows as |
|---|---|
| `Int`, `I8`, `I16`, `I64`, `Isize`, `U8`, `U16`, `U32`, `U64`, `Usize` | its decimal digits |
| `Float` | the same text `print` writes (at most fifteen significant digits) |
| `Bool` | `true` or `false` |
| `Char` | the character |
| `String` | itself |
| `Int?`, `Float?`, `Char?` and the other scalar optionals, and `String?` | the value, or `none` |

### Writing code that is generic over `Display`

`Display` is a trait bound like any other, and the trait is a check, not dispatch: `show` inside a bounded generic is resolved by ordinary overload resolution once `T` is concrete, so an `impl` costs nothing at a call site that does not use it.

<!-- prismio-check: pass -->
```prismio
import std.io

struct Version {
    major: Int,
    minor: Int
}

impl Display for Version {
    fn show(self) -> String {
        return self.major.show().concat(".", self.minor.show())
    }
}

fn labelled<T: Display>(label: String, value: T) -> String {
    return label.concat(": ", value.show())
}

fn main() -> Int {
    println(labelled("count", 3))                                // count: 3
    println(labelled("pi", 3.5))                                 // pi: 3.5
    println(labelled("release", Version { major: 0, minor: 1 })) // release: 0.1
    return 0
}
```

[`std.term`](/stdlib/term) uses the same bound: its style methods (`.red()`, `.bold()` and the rest) apply to anything that implements `Display`, not only to a `String`.

### When a value cannot be printed

If a type has no `Display`, the call is refused with "no overload of `println` accepts these argument types", and the message lists the argument types it was given and, for an optional, says how to take the value out. Add the `impl`, or convert the value to a `String` yourself.

## Number text

An integer wider than 64 bits and the floats other than `Float` print and convert like the others, with nothing more to import.

### Integers wider than 64 bits

`print`, `println`, `toString`, `as String` and string interpolation (`"${x}"`) accept an `Int<N>` or `UInt<N>` of any width.

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    let min: Int<128> = -170141183460469231731687303715884105728
    let top: UInt<256> = 1
    println(min)
    println(top << 255)
    return 0
}
```

```text
-170141183460469231731687303715884105728
57896044618658097711785492504343953926634992332820282019728792003956564819968
```

`toString(radix)` is not available past 64 bits. The call is rewritten to `intText(value, bits, signed)`, a generic function that takes the value apart in 32-bit digits and divides by 10^9, so nothing here needs a 128-bit division from the platform's runtime. It is quadratic in the width.

### `F16`, `F32`, `BF16` and `F128`

`print`, `println`, `toString()` and `toString(decimals)` are overloaded for each.

**`toString()` and `print` write the fewest digits that read back as the same number in the same type.** An `F32` written `0.1` prints `0.1`; printing its widening to a double would show `0.10000000149011612`, digits the type never had. `F16` needs at most 5 digits, `BF16` 4 and `F32` 9.

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    let third: F32 = 1.0
    println(third / 3.0)
    let h: F16 = 60000.0
    println(h * 2.0)
    return 0
}
```

```text
0.33333334
inf
```

`toString(decimals)` formats a fixed-point column, after widening to a `Float`. An `F128` prints as the `Float` nearest it, so a value that needs more than 17 digits is shown to 17.
