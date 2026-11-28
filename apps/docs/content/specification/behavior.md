---
title: Undefined and implementation-defined behavior
description: Boundaries where Prismio 0.3 rejects code, checks at runtime, or does not yet define portable behavior.
status: stable
draft: true
version: "0.3.0"
lastUpdated: "2026-11-12"
tags: [specification, undefined-behavior, portability, safety]
related: [specification/memory-model, compiler/targets, language/ffi]
---

Prismio 0.3 aims to reject known type and ownership violations, but it does not yet publish a complete undefined-behavior taxonomy. This page identifies portability boundaries so documentation does not imply guarantees absent from the compiler and runtime.

## Static rejection

Programs must be rejected for required lexical, parse, type, name-resolution, ownership, definite-return, unreachable-code, and invalid-control-transfer errors described elsewhere. Rejection is preferable to assigning undefined behavior to a statically detectable invalid program.

Examples include using a moved binding, assigning directly to an immutable binding, calling with the wrong arity/type, accessing a member on `T?`, returning a local stack array, or using `break` outside a loop.

## Defined runtime failure

`expect(none)` is a defined runtime failure path, not successful unwrapping and not a catchable language exception. The exact presentation and termination mechanism can remain implementation-specific while the program is not permitted to continue as though a value existed.

Link failure for a missing extern symbol is a build/toolchain failure rather than execution of a valid complete program.

## Current portability boundaries

The following boundaries are not portable language guarantees:

- Raw `Ptr` dereference and foreign-code behavior depend on the declared and actual C ABI contract.
- Array/list bounds behavior is not specified as a stable checked-access guarantee.
- Fieldless enum ordinal layout currently follows zero-based declaration order, but persistence and FFI code should not assume it without an ABI contract.
- Struct layout, padding, and alignment are backend/target defined unless an external declaration explicitly establishes a layout.
- Calling a foreign function through an incorrect declaration is outside compiler safety guarantees.
- WebAssembly output and runtime integration are experimental.

These areas require explicit application checks, narrow FFI wrappers, or target-specific documentation.

## Numeric behavior

Integer `+ - *` wrap in two's complement. Division or remainder by zero stops the program with a runtime error. The most negative value of a signed type divided by `-1` is itself, with remainder `0`. A shift is by its amount modulo the width of the shifted value. A build with `--overflow-checks` stops the program on a `+ - *` or `/` whose result does not fit. The [operators page](/language/operators#integer-edge-cases) has the table, including what is refused when written as a literal. Float-to-integer conversion is defined for every input: it truncates toward zero, saturates at the destination's bounds, and maps NaN to 0. LLVM lowering can impose preconditions whose violation is not a recoverable Prismio error.

Portable code validates divisors and numeric input before performing the operation.

`Float` is IEEE 754 binary64 (ISO/IEC 60559). `+ - * /` and `sqrt` are correctly rounded to nearest, ties to even. Comparisons follow IEEE 754: `!=` is true for a NaN operand, and the other comparisons are false. Signed zero is preserved through negation. `%` is C's `fmod`. The compiler may contract `a * b + c` into a fused multiply-add. A *loop reduction* is a local of float type, declared outside a loop, that the loop's body references only as `x = x + e`, `x = x - e`, `x += e` or `x -= e`, where `e` does not reference `x`; for one execution of that loop, the terms of a loop reduction may be added in any grouping and order, and every term is still computed and added exactly once. `--strict-float`, or `strictFloat` in a manifest profile, keeps every float add in source order. Exception flags and non-default rounding modes are not exposed. Transcendental functions come from the platform C library and may differ in the last bit between targets; see [`std.math`](/stdlib/math#floating-point-semantics).

## Bounds and storage

Each indexed collection has its own out-of-range rule:

| Indexing | Index outside `[0, length)` |
| --- | --- |
| `Array<T, N>` | a constant index is a compile error; any other stops the program with a bounds error |
| a `[T]` view | **undefined behaviour** (it does not carry its length yet) |
| `Slice<T>` | stops the program with a bounds error |
| `Vec<T>` | stops the program with a bounds error |

A `[T]` view is indexed with no check, and the compiler relies on every index being in range. After an access to `a[i]`, it treats `i` as having been in `[0, length)`, and it marks arithmetic on `i` as unable to wrap where that follows. An out-of-range index is therefore not just a stray read or write: it can change what arithmetic before or after it in the same function computes. Check an index that may be out of range against the length before using it. An `Array<T, N>` index is checked, so on it the same assumption is one the check makes true.

Returning local arrays is statically rejected to prevent a known stack escape, but this does not turn every raw pointer or foreign buffer operation into checked access.

Annotation-only local storage can be parsed/allocated by the current compiler without complete definite-initialization tracking. Programs must not read such a binding before an explicit assignment; its raw contents are unspecified. Initializing at declaration is the portable pattern.

## Layout and ABI

Struct field layout, padding, alignment, symbol mangling beyond declared extern behavior, enum ABI representation, and cross-version runtime representations are not stable Prismio ABI guarantees.

The current fieldless enum lowering uses declaration-order zero-based ordinals. Reordering variants can change that representation. Convert to an application-owned integer format at persistence or FFI boundaries.

`Isize` and `Usize` change with target pointer width. Raw `Ptr` provenance and lifetime follow the actual foreign/runtime contract, not the scalar copy behavior of the address value.

## Foreign code

Calling foreign code through an incorrect declaration lies outside language safety guarantees. Incorrect widths, calling conventions, retention contracts, allocators, or release functions can cause memory corruption even if Prismio semantic analysis succeeds.

FFI can also expose concurrency, long jumps, callbacks, signals, or mutation that 0.1 has no source-level model for. Such behavior is implementation/application-defined and must not be generalized into the Prismio memory model.

## Tags

A [tag](/language/tags) never changes what a conforming program computes. A program with every tag
deleted produces identical observable behaviour, or is accepted where a tag refused it
(`@unavailable`, `@noalloc`, `@deny`, a tag error). An implementation rejects a tag it does not
know, a tag on a construct that does not take it, a wrong argument, a repeated tag and a
contradictory pair. Hint tags (`@inline`, `@hot`, `@cold`, `@unroll`, `@vectorize`,
`@interleave`, `@likely`, `@unlikely`) may be ignored. `@noreturn` is checked: the body must not
return.

## Experimental behavior

AIF tier policy, report wording, annotation thresholds, and WebAssembly integration are experimental. They may be versioned and tested without becoming a permanent compatibility promise. An experimental feature still must not silently violate the stable type/ownership rules.

`expect(none)` is a defined runtime failure, not a successful conversion. Compile with `--verify` to detect supported allocation/free contract violations during testing; verification does not make raw FFI behavior safe.

## Reporting an unclassified boundary

A useful report includes the smallest source program, compiler and LLVM versions, complete command, target/host, optimization level, emitted IR when relevant, and observed result. A new classification should be accompanied by positive/negative tests and updates to this page.
