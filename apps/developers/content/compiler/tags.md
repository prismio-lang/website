---
title: Built-in tags
description: How @tags are parsed, stored beside the AST, checked by one sema table, and lowered to attributes, loop metadata, llvm.expect, symbol renames and the @noalloc check.
status: experimental
version: "0.3.0"
lastUpdated: "2026-12-28"
tags: [compiler, tags, parser, sema, loop-metadata, noalloc]
related: [compiler/frontend, compiler/semantic-analysis-and-types, compiler/diagnostics]
no-command: the page describes where the implementation lives; the language page has the runnable examples
---

The rule that shapes the implementation: **a tag never changes what a program computes.** No pass
rewrites the tree because of one, and a program with no tags compiles to byte-identical IR.

## Where each part lives

| Part | File |
|---|---|
| Grammar, and the hint tags that set modifier bits | `src/parse/tags.psm` |
| Storage, and what code generation asks | `src/ast/tags.psm` |
| The table of tags, use-site reports, warning levels | `src/sema/tags.psm` |
| `@noalloc` | `src/aif/noalloc.psm` |
| Loop metadata and `llvm.expect` | `runtime/llvm-api-backend.c`, `src/ir/stmt.psm` |
| `@symbol` rename | `src/ir/module.psm` (`irApplySymbols`) |
| Formatter line breaks | `src/fmt/layout.psm` (`fmtTagBreaks`) |

## Storage

Tags are not an AST field. Each tag list is a *site*: the `TAG` chain, what it was written in front
of (`TagTarget`), the node, and the source range it covers. A site that a later pass asks about is
filed under a key made of a namespace letter and the node's position. Generic instantiations, a
trait's default method copied into an `impl` and a `for` rewritten into a `while` keep spans, so tags
follow them with no pass carrying them. A loop's tags are keyed on its body block, as its label is.
`tagsReset` runs beside `langMarksReset` for each compilation.

## Parsing

The parser accepts a tag list anywhere one could be written, including parameters, generic
parameters and expressions, and records the list with that target. Sema then refuses it by name,
instead of the parser failing on `@`. A loop label is a name followed by `@`; a label is on its
name's line or is followed by a loop keyword, so a statement ending in a name can be followed by a
tagged statement.

## The table

`tagsCheckModule` runs at the start of `analyzeModule`, before any rewrite. It checks every site
(known name, target, arguments, duplicates, conflicts), registers `@allow`, `@warn` and `@deny`
ranges with `common.diagnostics`, warns about old modifier spellings outside the toolchain library,
lets `impl` members inherit a trait member's tags, and walks type and trait names. With no tags it
returns at once.

Adding a tag is: a line in `tagKnown`, `targetAllowed`, `tagPlace` and `argumentProblem`, then the
pass that acts on it. Function hints set `fn_attrs` bits at parse time and are checked here against
`fnFlagConflicts`, the same list the modifiers use.

## Use-site reports

`@deprecated`, `@unavailable`, `@experimental` and `@nodiscard` are reported where sema resolves a
name: `semaCallExpr` and `semaDynDispatch`, struct field lookup, enum variant construction and
patterns, codeset entries, associated constants and globals. A report is suppressed when the use is
inside the range of a declaration carrying the same mark, or inside an `impl` of a type that does.
Each is given once per position, so a generic body says it once.

## `@noalloc`

The memory analysis records, per function, calls it cannot see into, spawns and `dyn` calls, only
when some function carries the tag. After the solve, `aifCheckNoalloc` walks the call graph from each
tagged function and reports the first allocation site that is not tier T0 or recorded call. The
list of foreign and runtime functions known never to allocate is `neverAllocates`; add to it only
for a function whose C source shows it. A debug build runs the full analysis once for the check, so
the optimisation level does not change which programs compile.

## `@test` and `@expect`

`sema/testing.psm` runs after the checker. A test build records each `@test` function (and each declaration under
`@expect`) as a `TestCase`; every build then unlinks from the module what must not be emitted. In a test build
`generateTestDriver` (`ir/module.psm`) replaces the program's `main` with one that runs the test numbered by
`PRISMIO_TEST_INDEX`, and `project/test_run.psm` starts one process per test and reports `PASS`, `FAIL` or `SKIP`
through one `TestReport`.

Expectations live in `common/expectations.psm`. `sema/tags.psm` registers them before checking any tag, and
`common/diagnostics.psm` offers every error and warning to `expectClaim` first: a claimed one is counted apart,
silent on a terminal and `"severity":"expected"` in JSON. `diag_check_expectations` reports what nothing claimed
as `P4125`; `prismio test` defers that and fails the test instead. `check --expect-headers` registers a file's
`// expect-error:` lines the same way, which is what the language server passes.

## `@unchecked` and `unsafe { }`

Both mean one thing to code generation: no bounds compare on an `Array<T, N>` or `[T]` index. `irUncheckedDepth`
(`src/ir/context.psm`) counts the scopes the code being generated is inside. `generateFunction` sets it to 1 for an
`@unchecked` function and `generateStatement` (`src/ir/stmt.psm`) raises it around an `@unchecked` loop, found by
`tagsLoopUnchecked(body)` on the loop's body block, and around an `unsafe` block. `generateArrayIndexCheck`
(`src/ir/expr.psm`) returns before emitting the compare while it is above zero. Nothing else reads it: `Vec`
indexing, arithmetic and ownership checks are unchanged, and the callee of a call has its own count.

`unsafe` is a contextual word (`atUnsafeBlock` in `src/parse/stmt.psm`, listed in `src/lexer/vocabulary.psm`). The
parser lowers it to `if (true) { ... }`, like the platform blocks, and records the block's position with
`tagsMarkUncheckedBlock`; a variable called `unsafe` keeps compiling. The tag is registered in `tagLines` and allowed on
a function with a body or a loop (`targetAllowed`), so `neg_567` shows P4121 anywhere else.

The no-wrap facts of `src/ir/nowrap.psm` are unchanged: an index that ran is in range whether a compare stood in front
of it or the programmer vouched for it. Tests: `test_566_unchecked_scopes` (the results) and the `unchecked_scopes`
harness test in `tests/harness/codegen.py` (no `array_index_fail` call in the three unchecked forms, one in the checked).

## Loop metadata

`ir_loop_hints_begin` marks the branches that already reach a loop header, which are the way in.
`ir_loop_hints_end` attaches one `!llvm.loop` node to every other branch to the header. Every copy of
a loop made by the representation and range guards gets it. A loop replaced by a bulk copy or fill,
and the tiled copy of a sieve-shaped nest, do not. `benchmarks/tags/hints.psm` measures each hint.

## Not covered

The language server completes the built-in tags after `@`; no editor plugin highlights them yet. `std` and
`src` do not use tags until a seed that reads them is committed.
