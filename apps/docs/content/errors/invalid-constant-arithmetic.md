---
title: Invalid constant arithmetic
description: Fix a literal division by zero (P4113) or a literal shift amount outside the width (P4114).
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [error, arithmetic, division, shift]
related: [language/operators, errors/type-mismatch]
---

## Meaning

A literal in your arithmetic can never give a meaningful result. With `P4113`, an integer `/` or `%` has a literal `0` on its right. With `P4114`, a shift has a literal amount that is negative, or at least the width of the shifted value.

## Why it happens

Both operations have defined behavior when the program runs: a zero divisor stops it, and a shift amount is taken modulo the width. Written as a literal, each is almost certainly a mistake, so the compiler says so before the program is built.

## Invalid code

<!-- prismio-check: fail -->
```prismio
fn main() -> Int {
    let a = 7 / 0
    let b = 1 << 32
    return a + b
}
```

## Correct code

<!-- prismio-check: pass -->
```prismio
fn main() -> Int {
    let divisor = 7
    let a = 7 / divisor
    let b = (1 as I64) << 32
    return a - 1 + ((b >> 32) as Int) - 1
}
```

## Common fixes

Widen the shifted value before shifting it (`(1 as I64) << 32`), or correct the amount. For a divisor that can be zero, compute it first and test it before dividing.

In a generic function a literal amount that is only too large for some instantiations, such as `value << 40`, is not an error: it is taken modulo the width of each. A negative amount is refused everywhere.
