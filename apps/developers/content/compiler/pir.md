---
title: PIR, the middle IR
description: What PIR is in 0.3, the flags that dump, measure and interpret it, the differential, and the experimental --pir=plan leak fix.
status: stable
version: "0.3.0"
lastUpdated: "2026-11-28"
tags: [compiler, pir, ownership, drops, interpreter]
related: [compiler/ownership-and-drop-lowering, compiler/pipeline-and-driver, aif/overview, testing/fixed-point-verification]
---

PIR is a middle IR between the checked syntax tree and LLVM IR. It makes control flow, ownership
and memory effects explicit: branches and loops are regions, every exit says where it goes and
what it carries, each owned value has one consumer on each path, and reads and writes of fields,
elements and globals are ordered by state versions. The design is `docs/PIR_PLAN.md` in the
compiler repository, and the code is `src/pir/`.

**In 0.3, PIR does not generate code.** LLVM IR is still emitted from the syntax tree. A normal
build does not construct PIR at all. It exists behind four flags:

| Flag | What it does |
|---|---|
| `--emit-pir[=<file>]` | Writes the verified PIR as text, to standard output or to a file |
| `--pir-coverage` | Reports which functions PIR can build, and why it refuses the others |
| `--pir-run` | Interprets `main` over PIR instead of producing a binary |
| `--pir=plan` | Experimental and off by default: releases some values today's code leaks |

## A program to try them on

<!-- prismio-check: pass -->
```prismio
import std.io
import std.string

fn text(n: Int) -> String { return "a string longer than twelve bytes ".concat(n.toString()) }
fn words(n: Int) -> Vec<String> { return [text(n), text(n + 1)] }

fn pick(early: Bool) -> String {
    let a = text(1)
    let kept = a
    if (early) { return kept }
    return text(2)
}

fn main() -> Int {
    let mut hits = 0
    for i in 0..<100 {
        if (i >= 0 and words(i)[0].length > 2) { hits = hits + 1 }
        if (pick(i % 2 == 0).length > 0) { hits = hits + 1 }
    }
    println(hits)
    return 0
}
```

## Reading the dump

```bash
prismio build pir.psm --emit-pir=pir.txt
```

`pick` comes out like this. `own` values are consumed with `move`, the branch hands the value into
both arms, and `{world s0>s1}` is the state a call reads and writes:

```text
fn pick__Bool(%0 %early: copy Bool) -> String {
  pure %1: copy Int = const 1
  pure %6: copy Int = const 2
  %2: own String = call text__Int (%1)  {world s0>s1}
  %5 %kept: own String = branch %0 (move %2) @r1 {
    true(%3 %kept: own String):
      exit @fn.return(move %3)
    false(%4 %kept: own String):
      exit @r1.merge(move %4)
  }
  %7: own String = call text__Int (%6)  {world s1>s2}
  exit @fn.return(move %7)
}
```

`%5` is the value on the path that did not return it, and nothing consumes it. That is a leak
today, and the shape `--pir=plan` closes.

The verifier runs over every function PIR builds. A finding is a compiler bug, and the build fails.

## Coverage

```bash
prismio build pir.psm --pir-coverage -o pir
```

The report counts covered functions, verifier findings, ownership facts, and the refusals by
reason with the first function that met each. A refused function is skipped by the interpreter and
by `--pir=plan`; the program still builds. Measured on 2026-11-28:

| Input | Covered | Refused, by reason |
|---|---|---|
| The compiler (`src/main.psm`) | 4,748 of 4,759 | indirect call 11 |
| The standard library | 985 of 985 | none |
| `tests/test_*.psm`, their own functions | 2,402 of 2,528 | `async fn` 49, `spawn` 20, `region` 16, address of a place 12, indirect call 10, `dyn` call 4, task scope 4, aliased `inout` argument 3, index of a non-container 3, `dyn` construction 2, computed match pattern 2, untyped expression 1 |
| Hosted benchmarks, their own functions | 282 of 288 | `spawn` 6 |

"Address of a place" is a function that takes `&x` or `&mut x`.

## The interpreter

```bash
prismio build pir.psm --pir-run
```

`--pir-run` executes `main` with the language's semantics: a struct or `Vec` is a handle, strings
and containers are interpreter objects, and a failed bounds check or `expect` ends with the
compiled program's message and status. It reports on standard error each view read after the place
it was read from was written. A program that reaches a refused function or an unmodelled runtime
call ends with `pir ineligible:` and status 125.

It is not a leak checker for the compiled program. Its list of objects that never ended counts
only the ends PIR itself writes, so use `--verify` for what the binary releases.

## The differential

`tools/pir_differential.py` builds each program both ways and compares standard output and exit
status. It needs a compiler whose file name is not `prismio`, because that name is the launcher:

```bash
python3 tools/pir_differential.py --compiler <toolchain>/bin/<name>
```

With no paths it runs `tests/` and the hosted benchmarks. On 2026-11-28, 323 of 324 eligible test
programs agreed, with and without `--pir=plan`. The one disagreement is
`test_287_multi_statement_fill`, which asks about capacity a loop reserved ahead of its pushes.
`prismio verify` and `prismio gate` run the differential and fail on any other disagreement.

## `--pir=plan`: an experimental leak fix

```bash
prismio build pir.psm --pir=plan --verify
./pir
```

For the program above, `--verify` reports 350 of 651 blocks leaked without the plan and none with
it, with no violation either way.

The plan lets PIR decide *where* a value ends in cases today's code generator cannot, while the
ownership analysis ([AIF](/aif/overview)) still decides whether it may be released:

- **Moves at last use.** A field or `match` payload read out of a struct or enum that is built
  here, passed to no call and dead afterwards is moved out of it. The slot is cleared and the new
  owner releases the value.
- **An arm of `and`/`or`.** An owned temporary on the right-hand side that an element is read from,
  or whose callee may hand it back, is released at the end of that arm. `words(i)[0].length` above.
- **A path that does not return a value.** A binding that some `return` carries out under another
  name is released on every other path. `pick` above.

It only adds releases where there were none; it never moves or removes one. Without a move or a
drop, the emitted program is identical. The interpreter ends the object at each of these points
and stops with `pir violation` if it is used afterwards.

Measured on 2026-11-28 over `tests/` and the PIR probes, before the two fixtures written for the
drops: 3,635 leaked blocks without the plan, 785 with it, 0 violations. Building the compiler with
the plan on costs 8.8% more instructions than with it off, about 12% more wall time and 16% more
peak memory. That cost is why it is off by default.

## What it does not do yet

- It generates no code, and nothing optimises over it.
- Closures called as values, trait objects, tasks, `async`, `region`, `scope` and functions that
  take an address are refused.
- Most values it can see die and today's code does not release are left. In the compiler's own
  source the analysis answers that another holder may exist, and PIR cannot disprove it; the plan
  releases nothing there.
- A binding returned under another name is handled only when a call made it. A field read off a
  temporary, or a temporary `Vec` literal, on the right of `and`/`or` still leaks.
- Library functions are never changed: their code may not be the build's.
