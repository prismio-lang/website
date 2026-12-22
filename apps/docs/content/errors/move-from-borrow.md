---
title: Cannot move from a borrowed value
description: Fix Prismio code that drops or transfers ownership from an ordinary borrowed parameter.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [error, borrow, sink, ownership]
related: [language/ownership-and-borrowing, language/functions, errors/container-ownership]
---

## Meaning

Ordinary move-only parameters are borrowed. A function cannot drop them or transfer them into another owner.

The caller remains responsible for a default-borrowed value after the call. Allowing the callee to consume it would violate that signature contract.

## Why it happens

A helper may have evolved from observation to storage/destruction without changing its parameter mode. Container insertion also needs ownership, so pushing an ordinary borrowed struct/string/list triggers the same class of error.

## Invalid code

<!-- prismio-check: fail -->
```prismio
struct Item { value: Int }
fn consume(item: Item) { drop(item) }
fn main() -> Int {
    consume(Item { value: 1 })
    return 0
}
```

## Correct code

<!-- prismio-check: pass -->
```prismio
struct Item { value: Int }
fn consume(sink item: Item) { drop(item) }
fn main() -> Int {
    consume(Item { value: 1 })
    return 0
}
```

## Storing a borrowed value (`P4134`)

`cannot store a value borrowed through ...`. A struct literal, a field, an element or a module-level value keeps what it is given and releases it, so it cannot be given what the caller still owns: an ordinary or `inout` parameter, a field reached through one, or a name or `match` binder bound to either.

<!-- prismio-check: fail -->
```prismio
struct Item { tags: Vec<Int> }
struct Crate { item: Item }
fn pack(item: Item) -> Crate { return Crate { item: item } }
fn main() -> Int { return pack(Item { tags: [1] }).item.tags[0] - 1 }
```

Take the parameter as `sink` when the function keeps the value:

<!-- prismio-check: pass -->
```prismio
struct Item { tags: Vec<Int> }
struct Crate { item: Item }
fn pack(sink item: Item) -> Crate { return Crate { item: item } }
fn main() -> Int { return pack(Item { tags: [1] }).item.tags[0] - 1 }
```

When the caller goes on owning it and the struct only needs it for a while, declare the field [`borrow` or `borrow mut`](/language/ownership-and-borrowing#borrowing-fields). Otherwise store a value of the struct's own, built or copied on the spot. A struct of plain numbers, and a type with `impl Copy`, is copied and needs nothing. A `String` is copied too.

An element of a borrowed `Vec` is the caller's too where it goes into a struct literal, a field or a module-level value. Adding it to another `Vec`, as in `out.push(values[0])`, is allowed: both then count it.

From 0.4 the check also follows `??` and a function that hands its argument back: storing `same(values)` is refused where storing `values` would be. A value handed back through a function value or a trait object is still not seen.

## A field of a Vec element (`P4140`)

`cannot move a field out of a Vec element`. The element goes on owning its `Vec` and struct fields, and an enum element its payload as `match` binds it, so one cannot be put in a struct literal, field, element or module-level value, pushed, passed to a `sink` parameter or used as a `..` base. It cannot be returned either where the `Vec` dies with the function.

<!-- prismio-check: fail -->
```prismio
struct Row { cells: Vec<Int> }
fn first() -> Vec<Int> {
    let mut rows: Vec<Row> = []
    rows.push(Row { cells: [1] })
    return rows[0].cells
}
fn main() -> Int { return first()[0] - 1 }
```

A copy is the function's own:

<!-- prismio-check: pass -->
```prismio
struct Row { cells: Vec<Int> }
fn first() -> Vec<Int> {
    let mut rows: Vec<Row> = []
    rows.push(Row { cells: [1] })
    return rows[0].cells.clone()
}
fn main() -> Int { return first()[0] - 1 }
```

Reading the field, passing it to an ordinary or `inout` parameter, and returning it from a `Vec` the caller owns are all allowed. A `String` field is copied, and so is a struct of plain data or a `Copy` type. From 0.4 a field that a named function hands back is followed too: storing `same(old.edges)` is refused as storing `old.edges` is.

## A plain struct held inside something else (`P4116`)

`cannot move a flat struct out of a borrowed value`. A struct of plain data is stored inside the field, element or enum payload that holds it, so it cannot be given to a second owner by address. Out of a borrow (a field of a parameter or of an element, or a `match` binder) the compiler refuses to push or insert it into a `Vec`, to keep it in a global or in a binding assigned from a binder, or to return it.

<!-- prismio-check: fail -->
```prismio
struct Point { x: Int, y: Int }
struct Shape { origin: Point }
fn originOf(shape: Shape) -> Point { return shape.origin }
fn main() -> Int { return originOf(Shape { origin: Point { x: 0, y: 0 } }).x }
```

Say that it is a copy, either for the type or at the place. With `impl Copy` the compiler copies it wherever this error would be raised; without it, build the new value yourself, in a method such as `clone` or on the spot.

<!-- prismio-check: pass -->
```prismio
struct Point { x: Int, y: Int }
impl Copy for Point { fn copyOf(self) -> Self { return Point { x: self.x, y: self.y } } }
struct Shape { origin: Point }
fn originOf(shape: Shape) -> Point { return shape.origin }
fn main() -> Int { return originOf(Shape { origin: Point { x: 0, y: 0 } }).x }
```

A field of a value the function owns is copied without being asked for. An element itself, `v[i]`, has its own rule: see [views](/language/arrays-and-lists).

## Common fixes

Add `sink` when consumption is the function's contract, or stop consuming and keep the ordinary borrowed parameter.

Use `inout` instead when the callee needs caller-visible mutation but not ownership. Do not add `sink` solely to silence the diagnostic: doing so invalidates the caller's binding and is a public API change.
