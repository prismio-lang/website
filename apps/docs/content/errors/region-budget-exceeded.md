---
title: Region budget exceeded
description: Fix a Prismio region pin(bytes) whose converged AIF estimate exceeds the asserted memory budget.
status: experimental
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [error, region, budget, aif]
related: [language/annotations, compiler/aif, errors/refuted-pin]
---

## Meaning

Converged analysis estimates that a named region needs more bytes than its asserted `pin(N)` budget.

The budget is a compile-time AIF assertion for that region, not a process-wide memory limit or a request to truncate allocation.

## Why it happens

Allocation sites were added, inferred sizes increased, ownership now keeps data in the region longer, or an earlier budget was chosen without analysis evidence.

## Invalid code

<!-- prismio-check: fail -->
```prismio
struct Point { x: Int, y: Int }
fn make(i: Int) -> Point { return Point { x: i, y: i } }
fn main() -> Int {
    let mut total = 0
    region work pin(4) {
        let p = make(3)
        total = p.x
    }
    return total
}
```

The estimate is 8 bytes for one `Point` the region's arena serves, and the assertion says 4. The diagnostic is issued only after a converged estimate proves the claim false; an analysis that did not converge stays silent.

## Correct code

<!-- prismio-check: pass -->
```prismio
struct Point { x: Int, y: Int }
fn make(i: Int) -> Point { return Point { x: i, y: i } }
fn main() -> Int {
    let mut total = 0
    region work pin(8) {
        let p = make(3)
        total = p.x
    }
    return total
}
```

## Common fixes

Remove the budget, increase it using measured evidence, reduce region allocations, or split work across regions. Do not use the budget as an optimization hint; it is an assertion.

Opaque foreign allocations and runtime overhead may not be included, so passing the compiler budget is not proof of total peak memory. Record the compiler/AIF version with budget-sensitive tests.
