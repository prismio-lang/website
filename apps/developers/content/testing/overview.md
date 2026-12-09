---
title: Testing the compiler
description: The Prismio validation layers, the test engine behind `prismio suite`, its profiles, its cache keys and how to add a test.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [testing, compiler, contributing]
related: [testing/regression-suite, testing/fixed-point-verification, testing/aif-differential]
---

No single test proves a compiler change. Choose layers that match the risk.

- Positive programs prove accepted source produces the expected value.
- Negative programs prove invalid source is rejected with the intended diagnostic.
- IR and symbol checks prove a lowering or optimization shape.
- Runtime verification checks selected allocation and release behavior.
- The AIF differential compares compiler output with an independent oracle.
- Generation and fixed-point checks protect self-hosting determinism.
- Packaging tests protect installed layouts and embedded inputs.
- Platform CI protects native assumptions.
- Benchmarks measure performance after correctness checks pass.

## Running the tests

`prismio suite` runs the test engine in `tools/testkit`. Its first argument is a profile; any
other word is a test name or part of one.

```bash
prismio suite
```

```bash
prismio suite smoke
```

```bash
prismio suite -k lsp --suite tooling
```

| Profile | Runs | Uses cached passes | When |
|---|---|---|---|
| `smoke` | one test per suite and pipeline stage, plus last run's failures and changed fixtures | yes | every edit |
| `dev` (default) | every fixture and harness test | yes | while working |
| `full` | the same | no | before a commit that changes `src/`, `runtime/` or `std/` |
| `verify` | `full` on a packaged toolchain, then source lists, externs, both differentials and every benchmark checksum | no | before merging a feature |
| `gate` | lint, `verify` and the self-hosting checks on a packaged candidate (`prismio gate`) | no | before every push |
| `release` | `gate`, the sanitizer and benchmark smoke, and the documentation examples | no | release candidates |

Profiles that use no cached pass still record one. The profiles are
`tools/testkit/profiles.py`; the checks are `tools/testkit/checks.py`.

`-k`, `--suite`, `--tag` and `--changed` filter any profile, and a filtered run says so on its
last line. `--keep-going` runs everything after a smoke failure, `--list` names the selection,
`prismio suite affected` says which tests an uncommitted diff is expected to move and why,
`--report=json` and `--junit FILE` write reports, and `--repeat N` runs each test N times and
reports mixed outcomes as flaky.

## The compiler under test

The engine tests a copy of the toolchain, in a numbered slot under `.prismio/test-cache/`. The
compiler is `--compiler`, else `$PRISMIO`, else the project host
`.prismio/build/release/prismio`, else `dist/Prismio`. A compiler is a layout (`bin/`, `lib/`,
`stdlib/`), so a bare generation is refused. The slot's path is stable because emitted IR names
standard-library files by path.

## Discovery and metadata

- `tests/test_*.psm` is a positive fixture (suite `run`); `tests/neg_*.psm` a negative one
  (suite `diagnostics`).
- A fixture may add a header: `// test: suite=aif tags=views resources=threads cache=never`.
- A positive fixture is usually `@test` functions and no `main`: it builds into a program that runs them, so it
  goes through the same stages as any fixture. Keep a `main` when the whole program is the subject.
- A negative fixture usually states its diagnostics with `@expect`. Such a file (and one with a trapping or skipped
  test) is run by `prismio test` (kind `unit`), which must pass. `// expect-error:` is for what `@expect` cannot
  state: a diagnostic that is not the checker's, a note, or code it cannot tag.
- `// expect-error:`, `// expect-trap: <argument> => <message>` and
  `// expect-output: file.out` state what a pass is.
- Everything else is a harness test in `tests/harness/<suite>.py`:

```python
@harness_test(suite="ums", resources={"cpu": 2, "mem": 800, "objcache": EXCLUSIVE},
              reads=[],  # every path the test reads; [] when it reads none
              timeout=300)
def run_ums_project_test():
    ...
```

A harness test runs in a process of its own, with its own temporary directory (`scratch()`) and
`TMPDIR`, and returns true for a pass. It writes nothing into `tests/`.

The `ums` host scenarios work on a copy of the checkout, so a suite run never touches your
project host.

## Scheduling

One pool holds fixtures and harness tests. A test takes cpu tokens and a memory budget, and may
hold an exclusive lock (`objcache`, `qemu`, `quiet`). The smoke set, last run's failures and
changed fixtures go first and stop the run if they fail. The rest follow, longest first by
recorded duration. `quiet` tests run last, one at a time. `PRISMIO_TEST_JOBS=1` runs one test at
a time, for a failure that looks like interference. Nothing is retried.

## What is cached

A cached pass is shown as `cached` with the key that matched. Only passes are recorded, and a
failure discards the test's recorded passes.

| Key | Covers | Skips |
|---|---|---|
| K1 | the source closure (`--emit-deps`), the toolchain, the machine and linker | everything |
| K2 | the emitted IR, merged libraries and the backend identity | backend, link and run |
| K3 | the compiler's hash of everything it hands the linker (`--emit-link-key`) | the run |

Skipping is decided by the compiler's output, never by which source file changed: every `src/`
edit changes the one binary every test runs through. K2's backend identity is read from the
checkout, so K2 is off, and the run says why, when the compiler is older than the backend
sources or was built elsewhere.

Never cached: fixtures that use threads, channels, the clock, the file system, system calls or
standard input, and harness tests without a `reads` declaration. `--no-cache` (or
`PRISMIO_TEST_CACHE=0`) turns the cache off, and `--cache-clear` empties it.

`prismio suite --audit` records what each harness test opens and fails one that reads outside
its declaration. It is a Python-level record (an audit hook plus the compiler's `--emit-deps`
for sources named on a command line), so a test whose reads it cannot see is reported as opaque
and stays uncached.

## Choosing the right proof

| Change | Minimum focused evidence |
| --- | --- |
| Lexer/parser | AST shape, accepted fixture, malformed/recovery fixture, span check |
| Types/sema | positive fixture, exact negative rule, overload/generic interaction |
| Ownership/AIF | value assertion, manifest/tier assertion, verifier ledger, differential when model changes |
| LLVM lowering | IR shape or symbol assertion, verifier, native result |
| Runtime | direct C or source fixture, verifier/sanitizer, supported platforms |
| UMS/build | parser/lowering diagnostic, plan/command assertion, packaged execution |
| Optimization | correctness fixture, before/after IR or assembly, A/A timing floor and benchmark |

The full suite is an integration gate, not a substitute for a discriminating focused case. A new
test should fail on the previous implementation for the intended reason, pass on the change, and
avoid depending on unrelated output order or temporary paths.

Compiler documentation has its own checks. Frontmatter, slugs, and related links are audited, while
tagged Prismio snippets can be compiled during the documentation build.

## Design record

Why the engine is built this way, with its measured numbers, was a plan document in the compiler
repository. It was removed once the engine existed and is read with
`git show 3df157c:docs/TEST_ORCHESTRATION_PLAN.md`.
