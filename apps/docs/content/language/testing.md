---
title: Testing
description: Write tests with @test, check that code is rejected with @expect, and run them with prismio test.
status: experimental
version: "0.3.0"
lastUpdated: "2026-11-29"
tags: [test, expect, testing, assert, negative tests]
related: [language/tags, package-manager]
---

A test is a function with `@test` above it. It passes by returning and fails by trapping, as `assert` and
`panic` do.

<!-- prismio-check: pass -->
```prismio
fn add(a: Int, b: Int) -> Int { return a + b }

@test
fn addsTwoNumbers() {
    assert(add(2, 3) == 5, "2 + 3")
}

fn main() -> Int { return 0 }
```

Run one file's tests, or all of a project's [test targets](/package-manager):

```bash
prismio test tests/math.psm
prismio test
```

```
running 1 test(s)
  ok    math.addsTwoNumbers
1 passed, 0 failed
```

Testing is new in the development compiler (planned for 0.3).

A file with tests and no `main` also builds with `prismio build`: the program runs every test in order and stops
at the first that traps.

## Rules

- `@test` goes on a top-level function with no parameters, no result and no generics. `main` cannot be one.
- Nothing may call a test. A build of a program with a `main` checks it and leaves it out.
- Each test runs in a process of its own: a trap ends that test only, and tests do not share globals.
- Tests in the project modules a test file imports run too. Tests in the standard library do not.
- A test can sit beside the code it tests, so it can use that file's private names.

## Traps and skips

| Written | Passes when |
|---|---|
| `@test` | the function returns |
| `@test(traps: "words")` | it traps and the output contains the words |
| `@test(skip: "reason")` | never run; reported as skipped |

<!-- prismio-check: pass -->
```prismio
@test(traps: "out of range")
fn refusesABadIndex() {
    let values: Vec<Int> = [1]
    let second = values[5]
}

fn main() -> Int { return 0 }
```

## Code that must not compile

`@expect("P4120")` says the checker must report that [diagnostic](/compiler/diagnostics) on the code below it.
Add `message:` to require words of the message too.

<!-- prismio-check: pass -->
```prismio
@unavailable("removed: use total")
fn sum() -> Int { return 0 }

@test
fn removedNamesStayRemoved() {
    @expect("P4120", message: "use total")
    let x = sum()
}

@expect("P4001")
fn usesAMissingName() -> Int { return missing }

fn main() -> Int { return 0 }
```

- It goes on a statement of a `@test` function, or on a function, struct, enum or global.
- The code it covers is checked and never emitted. Nothing else may use it.
- A test holding an `@expect` is decided by the compile and **is not run**, so keep run-time checks in a test of
  their own.
- Repeat `@expect` for several diagnostics. It matches only what is reported inside the code it covers.
- If nothing is reported, that is error `P4125`. A different or additional error is reported as usual.
- Only the checker's `P4xxx` codes can be expected. Syntax errors and memory-analysis errors such as `@noalloc`'s
  cannot.

In an editor an expected diagnostic is not underlined as a problem: it is a hint, with its message at the end of
the line.

## Whole files that are rejected

A syntax error cannot be wrapped in a tag. For a file that is meant to be rejected, write what it should say at
the top:

```prismio
// expect-error: expected `)`
fn broken( {
```

An editor (and `prismio check --expect-headers`) then shows matching errors as hints. `prismio build` still
rejects the file.
