---
title: PIR, the middle IR
description: What PIR is, the code generation that now emits from it, the plan every build follows, the flags that dump, measure and interpret it, and the differential.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-26"
tags: [compiler, pir, ownership, drops, interpreter]
related: [compiler/ownership-and-drop-lowering, compiler/pipeline-and-driver, aif/overview, testing/fixed-point-verification]
---

PIR is a middle IR between the checked syntax tree and LLVM IR. It makes control flow, ownership
and memory effects explicit: branches and loops are regions, every exit says where it goes and
what it carries, each owned value has one consumer on each path, and reads and writes of fields,
elements and globals are ordered by state versions. The design is `docs/PIR_PLAN.md` in the
compiler repository, and the code is `src/pir/`.

**PIR is a stage of every build.** After type checking, the compiler builds PIR, verifies it and
writes a [plan](#the-plan): which values are moved at last use, which are dropped on exit edges, and
what each assignment to a local may release.
The ownership analysis and code generation follow that plan.

**Code generation emits from PIR** (the default since 2026-12-26, after 0.3; in 0.3, LLVM IR was emitted from the
syntax tree). Each function lowering covers is turned into flat steps (`src/pir/lower*.psm`) that
`src/ir/pir_body.psm` runs, handing values to the statement walk's expression emitters. A function lowering refuses is
emitted by the walk, one function at a time. In a function that keeps names, the walk still emits each loop and takes
its body from PIR's steps.

| Flag | What it does |
|---|---|
| `--emit-pir[=<file>]` | Writes the verified PIR as text, to standard output or to a file |
| `--pir-coverage` | Reports which functions PIR can build and emit, why it refuses the others, and what the plan moves and drops |
| `--no-pir-emit` | Emits every function from the syntax tree, to compare the two. Single-file builds only |
| `--pir-run` | Interprets `main` over PIR instead of producing a binary |

Every build follows the plan; there is no switch that leaves it out.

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
  drop path (move %5)
  exit @fn.return(move %7)
}
```

`%5` is the value on the path that did not return it. `drop path` is the plan consuming it there;
without the plan the string would leak.

The verifier runs over every function PIR builds. A finding is a compiler bug, and the build fails.

## Coverage

```bash
prismio build pir.psm --pir-coverage -o pir
```

The report counts covered functions, verifier findings, ownership facts, and the refusals by
reason with the first function that met each. A refused function is skipped by the interpreter and
by the plan; the program still builds. Measured on 2026-12-08 (the second row on 2026-12-07):

| Input | Covered | Refused, by reason |
|---|---|---|
| The compiler (`src/main.psm`), with the library it uses | 5,578 of 5,578 | none |
| `tests/`, the PIR probes and the hosted benchmarks, their own functions | 3,605 of 3,774 | `async fn` 53, `spawn` 37, `dyn` call 18, `region` 17, address of a place 13, untyped expression 11, `dyn` construction 6, task scope 5, aliased `inout` argument 3, computed match pattern 3, index of a non-container 3 |

A call of a function value is a call of a generated `call` function, built like any other.

The report ends with each of the program's functions that does something with a parameter
(`src/pir/signatures.psm`): `keeps` lists the parameters (from 0) still reachable after the call
other than through the result, `answers` those the result may be or view, and `exact` marks a
function whose every `return` answers a whole parameter.

```text
  signatures:
    pick__Struct_N_Struct_N_Bool answers 0,1 exact
    wrap__Struct_N keeps 0
    view__Struct_H answers 0
```

A builtin, an extern or a refused function is taken to keep and answer every argument. Nothing in a
build reads these records yet.

"Address of a place" is a function that takes `&x` or `&mut x`.

## The interpreter

```bash
prismio build pir.psm --pir-run
```

`--pir-run` executes `main` with the language's semantics: a struct or `Vec` is a handle, strings
and containers are interpreter objects, and a failed bounds check or `expect` ends with the
compiled program's message and status. It reports on standard error each view read after the place
it was read from was written. A view of a `Vec` element is not one: it is the `Vec` and the index,
read again once the `Vec` is written. So is a struct held inside such an element, and an element read
through a slice. A `String`, a `Vec` or a struct the element points to, read before the write, stays a
view of the old one and is reported. A struct element passed to a call is the `Vec` and the index too
where the parameter takes that form, and stays the element it was otherwise. Both the compiler and the
interpreter ask `src/aifcore/param_views.psm`: a plain borrow, of a function reached only by direct calls
that returns nothing or a scalar, only reads the parameter's fields or passes it on, reads no field held
inside it, and may store over an element of that type, with some call passing it a view. Every condition
comes from the checked program, never from the analysis, whose facts differ with the analysis level.
Where the analysis counts the element type, the compiled call holds the element until it returns, so
that a callee which stores over the index does not free what its caller passed. It goes on holding it
where the callee returns the element or a view into it, or may keep it, and where the call starts a
task. A struct field's store takes no count while the struct's release gives one back, so a counted
element put into a field, a module-level value or a result takes one from its `Vec`, and a counted
struct read out of a field into a second holder is pinned and never released. A program that reaches a refused function or an unmodelled runtime
call ends with `pir ineligible:` and status 125.

It is not a leak checker for the compiled program. Its list of objects that never ended counts
only the ends PIR itself writes so use `--verify`
for what the binary releases.

## The differential

`tools/pir_differential.py` builds each program both ways and compares standard output and exit
status. It needs a compiler whose file name is not `prismio`, because that name is the launcher:

```bash
python3 tools/pir_differential.py --compiler <toolchain>/bin/<name>
```

With no paths it runs `tests/` and the hosted benchmarks. On 2026-11-28, 329 of 330 eligible test
programs agreed. The one disagreement is
`test_287_multi_statement_fill`, which asks about capacity a loop reserved ahead of its pushes.
`prismio verify` and `prismio gate` run the differential and fail on any other disagreement.

## The plan

```bash
prismio build pir.psm --verify
./pir
```

For the program above, `--verify` reports none of 651 blocks leaked, with no violation.

The plan lets PIR decide *where* a value ends in cases the code generator alone cannot, while the
ownership analysis ([AIF](/aif/overview)) still decides whether it may be released:

- **Moves at last use.** A field or `match` payload read out of a struct or enum that is built
  here, passed to no call and dead afterwards is moved out of it. The slot is cleared and the new
  owner releases the value.
- **An arm of `and`/`or`.** An owned temporary on the right-hand side that an element is read from,
  or whose callee may hand it back, is released at the end of that arm. `words(i)[0].length` above.
- **A path that does not return a value.** A binding that some `return` carries out under another
  name is released on every other path. `pick` above.

- **What an assignment replaces.** A `let mut` value that another binding takes is released at each
  reassignment when that binding is dead by then. Where the old value, or a view of it, is still
  read later in the same block, it is released when the block is left instead:

<!-- prismio-check: pass -->
```prismio
import std.io
import std.string

fn word(n: Int) -> String { return "a string longer than twelve bytes ".concat(n.toString()) }
fn peek(s: String) -> String { return s }

fn main() -> Int {
    let mut cur = word(0)
    for i in 1..<4 {
        let held = peek(cur)
        cur = word(i)
        println(held)      // the old value: released at the end of this pass
    }
    println(cur)
    return 0
}
```

One decision goes the other way. A field, element or `match` binder read out of a local is a view of
it, and the code generator alone releases the local's old value under such a view. Where PIR sees the
view read after the store, that store does not release it there. It is released when the block is
left, as above, or kept where something outlives the block:

<!-- prismio-check: pass -->
```prismio
import std.io
import std.string

struct Named { label: String, id: Int }

fn named(n: Int) -> Named {
    return Named { label: "a label longer than twelve bytes ".concat(n.toString()), id: n }
}

fn main() -> Int {
    let mut node = named(1)
    let label = node.label
    node = named(2)
    println(label)       // the first label; the old struct lives until `main` returns
    println(node.id)
    return 0
}
```

Apart from that store, the plan only adds releases where there were none; it never moves one.
Releasing at the end of a block is declined where the block is left from further in (a `return`,
`break` or `continue` nested inside it, after the store) and for a bare `{ }` block. Where PIR
makes no plan, the code generator keeps every value of such a local. The interpreter ends the
object at each of these points and stops with `pir violation` if it is used afterwards. A planned
move that code generation did not emit fails the build as a compiler bug.

## What it does not do yet

0.3 ships the plan above. Witnesses, `delegate`, a reader for the parameter signatures that
`--pir-coverage` prints, the fact engine and the cost cut are planned for 0.4
(`docs/PIR_PLAN.md` §20.5).

- It does not emit every function. On 2026-12-26 the compiler had 18 it refused (`--pir-coverage` says why), and
  `tests/`, the benchmarks and the probes had more, so the statement walk stays.
- Nothing optimises over it beyond the range facts that drop checks.
- What a task or a future holds is never released: the analysis takes it to have escaped.
- A local handed to `spawn`, or one whose address is taken, keeps what each assignment replaces: a task or a
  pointer may still be reading it.
- Most values it can see die and today's code does not release are left. In the compiler's own
  source the analysis answers that another holder may exist, and PIR cannot disprove it; the plan
  releases nothing there.
- A binding returned under another name is handled only when a call made it. A field read off a
  temporary, or a temporary `Vec` literal, on the right of `and`/`or` still leaks.
- Library functions are never changed: their code may not be the build's.
