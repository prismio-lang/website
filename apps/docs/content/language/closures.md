---
title: Closures
description: "Prismio 0.3 closures -- a struct, a call function, and overload resolution; closure bounds (F: Fn(A) -> R) that check a closure and solve a result type from it."
status: stable
version: "0.3.0"
lastUpdated: "2026-09-27"
tags: [closures, lambdas, higher-order, generics, captures]
related: [language/traits, language/methods, language/generics, stdlib/vec, stdlib/option]
---

A closure is written `|parameters| expression`.

<!-- prismio-check: pass -->
```prismio
import std.io

fn applyTwice<F>(f: F, x: Int) -> Int {
    return f(f(x))
}

fn main() -> Int {
    println(applyTwice(|x: Int| x + 3, 10))
    return 0
}
```

## What a closure actually is

A closure is **a struct and a function**, and the dispatch is
[overload resolution](/language/functions). `|x: Int| x > threshold` lowers to:

```text
struct Closure$12$0 { threshold: Int }
fn call(self: Closure$12$0, x: Int) -> Bool { return x > self.threshold }

Closure$12$0 { threshold: threshold }        // at the use site
```

and `f(x)` inside the generic that received it is rewritten to `call(f, x)`.

The consequences are worth stating, because they are what make closures cheap here:

- **There is no function pointer, no vtable and no indirect call.** Each closure has its own type,
  each generic that takes one is specialized for it, and the call is direct.
- **A closure's own type has no spelling.** `Closure$12$0` is compiler-generated. A generic receives it
  through a type parameter — `fn each<T, F>(items: Vec<T>, f: F)`, which a [closure bound](#closure-bounds)
  can constrain — and everything that keeps one uses a [function type](#function-types).

A closure's body may answer nothing: `|x: Int| println(x)` is a closure whose `call` has no return type, and a generic that only calls it — `v.forEach(|x: Int| println(x))` — accepts it as it accepts any other.

## Function types

`fn(A, B) -> R` is a function held as a value, and `fn(A)` one that answers nothing. A closure or a named function converts to it wherever one is expected: a binding, an argument, a return, a struct field, a `Vec` element.

<!-- prismio-check: pass -->
```prismio
import std.io
import std.string

struct Button { label: String, onClick: fn(Int) -> String }

fn double(x: Int) -> Int { return x * 2 }

fn adder(n: Int) -> fn(Int) -> Int { return |x: Int| x + n }

fn compose(sink f: fn(Int) -> Int, sink g: fn(Int) -> Int) -> fn(Int) -> Int {
    return |x: Int| g(f(x))
}

fn button(i: Int) -> Button {
    let prefix = "button ".concat(i.toString(), ": ")
    return Button { label: "ok", onClick: |x: Int| prefix.concat(x.toString()) }
}

fn main() {
    let mut ops = Vec<fn(Int) -> Int>()
    ops.push(double)
    ops.push(adder(100))
    ops.push(compose(adder(1), adder(2)))
    for op in ops {
        println(op(3))                 // 6, 103, 6
    }
    println(ops[1](1))                 // 101
    println(button(7).onClick(5))      // button 7: 5
}
```

- **A function value owns what it captured.** Calling it borrows it. Assigning or passing it to a `sink` parameter moves it, as any value that owns memory.
- **A closure that captures something only borrowed cannot become one**, because the value could outlive what was borrowed: a parameter that is not `sink`, a view of an element, a slice. Capture a copy (`let owned = name.clone()`) or take the parameter as `sink`.
- **A named function converts by the expected type**, which also chooses among overloads: `let f: fn(String) -> Int = size`.
- **It is not a function pointer.** The compiler sees the whole program, so each function type becomes an enum with one case per closure or function that is ever turned into it, and a call picks the case (defunctionalization). The calls are direct, a value of the type grows with the number of cases, and it cannot be given to C as a callback.
- **Not yet:** handing one to a spawned task; an optional function type; storing one in a `HashMap` (values must be `Copy`); `if` and `match` as values whose branches are closures.

A `Fn(A) -> R` bound still accepts a closure directly, with no function value in between.

## Parameter types are written

`|x: Int| x + 1`, not `|x| x + 1`. Inferring a closure parameter means solving it from the callee's
signature at the call site, which is a separate feature; the syntax does not change when it arrives.

The body is an **expression** or a [block](#block-bodies). `|a: Int, b: Int| a * b + 1` is one closure.

`||` is a closure with no parameters:

<!-- prismio-check: pass -->
```prismio
import std.io

fn run<F>(f: F) -> Int {
    return f()
}

fn main() -> Int {
    println(run(|| 42))
    return 0
}
```

## Captures are by value

A free name in the body that refers to a local becomes a field of the closure's struct, initialized
from that local. Globals and function names are not captured — they are reachable already.

For a scalar that is a copy. **For an owned value it is a move**, and the original binding is dead
afterwards:

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    let names: Vec<String> = ["apple", "apricot", "fig"]

    let needle = "ap".concat("")
    println(names.countWhere(|s: String| s.startsWith(needle)))
    return 0
}
```

**A closure that assigns a captured variable works on its own copy.** Its state lives between calls, so a
counter closure answers 1, 2, 3, but the outer variable never changes. Reading that variable in the enclosing
function after the closure was made is therefore an error, rather than a quiet stale value:

<!-- prismio-check: fail -->
```prismio
import std.io

fn main() -> Int {
    let mut count = 0
    let bump = || {
        count += 1
        return count
    }
    bump()
    println(count.toString())
    return 0
}
```

Read the value through the closure, or give the closure a variable of its own, and the program is fine.

By value is not a default chosen over borrowing — it is the only sound option today, because
Prismio has no way to hold a borrow in a struct field. `.clone()` the value first if the original
is needed afterwards.

This is also why closures cost the ownership model nothing. A capture is spelled as an ordinary
struct-literal field, so an owned capture is moved into a field exactly the way any other struct
literal moves one; there is no new escape route and no new lifetime rule.

## A function type that may be absent, and closures in branches

`(fn(Int) -> Int)?` is a function type that may be `none` (the parentheses keep the `?` off the result). A closure
converts to it where it is written, and `if`/`match` values may have closure branches when the value is stored as a
function type:

<!-- prismio-check: pass -->
```prismio
struct Hooks { onDone: (fn(Int) -> Int)? }

fn main() -> Int {
    let a = Hooks { onDone: |n: Int| n + 1 }
    let b: fn(Int) -> Int = if (a.onDone != none) { |x: Int| x * 2 } else { |x: Int| x }
    if (a.onDone != none) {
        let f = expect(a.onDone)
        return f(1) + b(2) - 6
    }
    return 1
}
```

Without the written function type, two closures are two types and the branches disagree; the error says where to
write it.

## Leaving the parameter types out

Where the closure meets a type that says what its parameters are, write only the names:

<!-- prismio-check: pass -->
```prismio
fn apply<T, U, F: Fn(T) -> U>(x: T, f: F) -> U { return f(x) }

fn main() -> Int {
    let double: fn(Int) -> Int = |x| x * 2
    let a = apply(4, |x| x + 1)         // T is solved from 4, so x is an Int
    let o: Int? = 5
    let b = o.map(|v| v * 2)
    return double(a) + expect(b) - 20
}
```

The type comes from a `fn(A, B) -> R` that the closure is converted to, or from an `F: Fn(T) -> U` bound once the
other arguments have solved `T`. Written anywhere else, `|x| x + 1` is an error that names the parameter.

## Three spellings of one call

`call`'s first parameter is the receiver, so a closure is a [method](/language/methods) like any
other, and these are the same call:

```text
f(x)
call(f, x)
f.call(x)
```

## Closure bounds

A plain `F` accepts anything, and a mistake surfaces inside the generic's body. A **closure bound**
states the signature the closure must have, in the same places a [trait bound](/language/traits)
goes:

<!-- prismio-check: pass -->
```prismio
import std.io

// `U` appears only in the result, so it is solved from the closure.
fn describe<U, F: Fn(Int) -> U>(n: Int, f: F) -> U {
    return f(n * 10)
}

fn combine<A, B, R, F: Fn(A, B) -> R>(a: A, b: B, f: F) -> R {
    return f(a, b)
}

fn twice<T, F>(x: T, f: F) -> T where F: Fn(T) -> T {
    return f(f(x))
}

fn shout(f: impl Fn(String) -> String, word: String) -> String {
    return f(word)
}

fn main() -> Int {
    println(describe(3, |x: Int| x + 1))                        // 31: U is Int
    println(describe(3, |x: Int| x.toString() + "!"))           // 30!: U is String
    let prefix = "sum="
    println(combine(3, 4, |x: Int, y: Int| prefix + (x + y).toString()))   // sum=7
    println(twice(3, |x: Int| x * 3))                           // 27
    println(shout(|s: String| s.toUpper(), "hey"))              // HEY
    return 0
}
```

`Fn(A, B) -> R` lists the closure's parameter types and its result. It can be written:

- on a type parameter, `F: Fn(Int) -> U`;
- in a `where` clause, `where F: Fn(T) -> T`;
- as a parameter's type, `f: impl Fn(String) -> String`, which is shorthand for a type parameter
  used once.

**The result type is solved from the closure.** A type parameter that appears only in the result,
such as `U` above, has no argument to be read from, so the compiler takes it from what the closure
returns. `describe` returns an `Int` for one closure and a `String` for another, and nothing at the
call names either. This is how a [`T?`'s `map`](/stdlib/option#map-and-andthen-take-a-closure) is
written. It works through a generic result too: `andThen`'s bound is `Fn(T) -> U?`, and `U`
is found inside the optional the closure returns.

**A closure that does not fit is refused, and both signatures are named:**

```text
error[P4001]: this closure is `Fn(String) -> String`, and `map` needs `Fn(Int) -> String`
error[P4001]: Int is not a closure, so it is not `F: Fn(Int) -> Int`
  note: pass a closure: `|x: T| ...`
```

The parameter types must match exactly, as for any call, and so must the result. A bound must name
its result: `F: Fn(Int)` alone is a parse error, because a closure always returns a value and the
bound has to say which.

## Block bodies

A closure whose work takes statements has a block for a body, and **the block's last expression is its value**. This is the one place a final expression answers; a function body returns only through `return`.

<!-- prismio-check: pass -->
```prismio
import std.io

fn run<F>(f: F, x: Int) -> Int {
    return f(x)
}

fn main() -> Int {
    let base = 100
    let result = run(|x: Int| {
        let doubled = x * 2
        doubled + base
    }, 5)
    println(result)       // 110
    return 0
}
```

A block body may declare locals, loop and `return` early, and a `let` that reuses the name of an outer local shadows it rather than capturing it. A closure whose block ends in a statement, such as a call to `println`, answers nothing. A map literal as a closure's whole body must be parenthesised, since a `{` after the parameters now opens a block.

## A closure that changes what it is lent

A closure parameter may be `inout`, as a function's may: the closure is lent the value itself, and what it does to it is done where it lives. That is how a `HashMap`'s [`modify`](/stdlib/map#changing-a-value-in-place) changes a stored `Vec` with no copy. An `inout` parameter has to be a `Vec`, a struct, an array or a slice, as it does anywhere else.

<!-- prismio-check: pass -->
```prismio
import std.io

struct Table {
    rows: Vec<Vec<Int>>
}

fn lend<F>(table: Table, at: Int, f: F) {
    f(table.rows[at])
}

fn main() -> Int {
    let first: Vec<Int> = [1, 2]
    let second: Vec<Int> = [10]
    let table = Table { rows: [first, second] }
    lend(table, 1, |inout row: Vec<Int>| { row.push(5) })
    println(table.rows[1].length)      // 2
    return 0
}
```

A closure still cannot capture the thing it is lent from: a capture is a move or a copy, so `m.modify(key, ...)` cannot name `m` inside.

## Not in 0.3

- Inferred parameter types where nothing says them: `let f = |x| x + 1` is an error. Types are inferred only where a `fn(...)` type or an `F: Fn(T) -> U` bound says them.
- Storing a function value in a global.
- Borrowing captures, and a `move` keyword to opt out of them.
- Recursive closures.

A closure taken as a `F` type parameter and called within the call covers `map`, `filter`, `sortBy`
and the rest of [the list algorithms](/stdlib/vec), which is what 0.1 set out to reach.
