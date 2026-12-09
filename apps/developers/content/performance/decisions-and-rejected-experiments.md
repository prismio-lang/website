---
title: Performance decisions and rejected experiments
description: What was tried to make Prismio faster or smaller, what each attempt measured, and why the obvious alternative lost, so a contributor does not re-derive a negative result.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [performance, decisions, benchmarks, llvm, runtime]
related: [performance/investigation-method, performance/telling-a-difference-from-noise, runtime/collection-representations, llvm/runtime-ir-and-optimization]
---

This page is the project's memory of *outcomes*: the decisions that were measured rather than
argued, and the changes that were built, measured and reverted. [Performance investigation
method](/performance/investigation-method) says how to run an experiment; this says what the
experiments already found. Read the entry for an area before proposing a change in it, and add an
entry when you reject one. The machine is an Apple M-series Mac unless an entry says otherwise, every
comparison is interleaved with matching checksums, and a ratio below 1 means Prismio got faster.

The original write-ups, with the raw samples, were dated session records in `aif/evidence/`. They
were removed from the tree on 2026-10-07 and remain in Git history at the commit named in
[Where the raw data went](#where-the-raw-data-went).

## Representation and types

### `Int` is signed 32-bit, and the arguments for widening it measured zero

Decided 2026-08-26. The case for a 64-bit default is *indexing* (Go and Swift: a default integer that
can address any array) or, against it, *density* (Rust's `i32` fallback). Three measurements settled it
here:

| question | result |
|---|---|
| Does a 32-bit index cost a sign-extend per access? | No. The same loop with an `i32` index, an `i32` index with `nsw`, and an `i64` index ran 0.226, 0.225 and 0.225 ms (stride) and 0.529, 0.526 and 0.526 ms (saxpy). AArch64 emits no `sxtw` in the loop and x86-64 one `movslq`, in setup. That holds for a counted loop. A loop that stops on the data, like quicksort's scans, pays one per access until something proves its counter cannot wrap (below). |
| Would making overflow undefined (`nsw`) help? | Not in time. Adding `nsw` to every `add`/`sub`/`mul i32` in three real programs made all three *slower*: 1.014×, 1.006×, 1.005×. Over the 62 hosted workloads it moved the geomean by 0.9986×, inside noise. Counting instructions on the freestanding suite found four tight integer loops where it did matter, by 2–12%, and the compiler now recovers three of them without it: see [Overflow stays defined; loops get the facts instead](#overflow-stays-defined-loops-get-the-facts-instead). |
| What does a wider `Int` cost? | 1.33× on a struct-field step over 20,000 eight-field records (27.15 ms with `Int`, 36.11 ms with `I64`), and 1.76×–2.15× in a C control. Twice the bytes per cache line is half the SIMD lanes. |

So `Int` stays 32-bit and wraps; `I8`, `I16`, `I64` and the unsigned widths exist for data that needs
them. The cost is real and was seen three times during the work: silent wraparound. A benchmark's own
`Int` arm printed 1,856,082,944 where the `I64` arm printed 800,720,000,000. A checked mode is priced at
4.1× (stride) to 4.4× (saxpy) using clang's signed-overflow sanitizer as a stand-in, so overflow checking
can only be a debug mode, which is what `--overflow-checks` is.

### Scalar-element lists are stored inline

`Vec<Bool>` and `Vec<Int>` used to spend a pointer slot per element because the inline-element decision
answered "not a struct". They are stored at their own width now: `Vec<Bool>` at 4,000,000 elements went
from 64.0 MB to 9.2 MB, `Vec<Int>` to 32.7 MB, and a sieve to 2,000,000 ran 1.25× faster.

The first version made a pure read loop **2.31× slower** (2.14 ms to 4.94 ms over 20M reads), because an
inline scalar list left the lowering that inlined and vectorised the access for a curated call that did
not vectorise. The fix is a backend intrinsic that resolves the representation inside the access (the flat
arm is constant-stride address arithmetic and a typed load): 1.94 ms, 0.346× of the regressed build, with a
16-lane NEON reduction. Scalar `set` was curated the same way, 18.929 ms to 7.721 ms. Lesson: a change to
what a list *is* has to be priced on a read loop and a write loop separately.

### Null for the empty variant of a recursive enum

`enum Tree { Empty, Node(Tree, Int, Tree) }` with exactly one empty variant emits null for `Empty`, and
a `match` reads the variant from pointer nullness instead of a tag load. `tree_traversal` went from
0.641 ms to 0.340 ms (1.88×), and `recursive_tree_rebuild` from 0.557 ms to 0.345 ms (1.61×). It is null
pointer optimisation applied to a user enum; the generated releases already stopped at null.

### The compiler does not choose element widths or map representations

Measured and rejected 2026-11-11. A compiler that can prove what values a container holds could store it
more cheaply, and C++ and Rust cannot, because layout is observable to their programs. Two forms were
priced, and both died on the same test: *how often do real programs have the shape?*

**Narrower `Vec` elements.** The prize is real on kernels. The same values held as `Int`, `U16` and `U8`,
written in Prismio:

| kernel | U16 | U8 |
|---|---:|---:|
| scan into an `Int` sum, 256 KB as `Int` | 0.59× | 0.35× |
| the same, 64 MB | 0.46× | 0.22× |
| scan into an `I64` sum, in cache | 1.26× | **1.25× slower** |
| random gather, 64 MB table | 0.74× | 0.44× |
| `convolution`, `vector_dot` (suite, inputs narrowed) | | 0.90×, 0.87× |

A narrow element fills four times the SIMD lanes, so a scan wins even in cache, but only when what reads it
is 32 bits or narrower: widening each byte to 64 bits costs more than the bytes save. Then the count: of
the 62 `Vec<Int>` allocations in the compiler's own `src/`, the largest real Prismio program, **one** holds
provably small values (a 0/1/2 flag per token in the formatter). The rest hold counters, offsets, indices
and ids that grow with the input. `std/` and `lsp/` have none. About 24 of 57 in the hosted suite qualify,
nearly all synthetic inputs filled with `i % K`, which is how a benchmark makes data. Narrowing would
mostly reward the benchmarks.

**Tables for dense-key maps.** Six of the compiler's eight `Int`-keyed `HashMap`s are keyed by
`irNameId`, which hands out ids sequentially from 0, so a table would serve them. Sampling the compiler
from process start at 1 ms while it built the hosted suite found 4 of about 671 main-thread samples in any
map or set function, and 1 in an `Int`-keyed one. The hot map is name interning, keyed by `String`. The
only dense-key maps that matter are `hashmap_insert_lookup`, `key_value_update` and `mixed_map_removal`,
keyed `0..n`, and a table there would stop measuring what they exist to measure.

### `list_new` allocates nothing until the first push

`list_new()` allocated a four-pointer block that the first inline push immediately freed and replaced, a
malloc/free pair of pure waste. It is capacity 0 now, as Rust's `RawVec::NEW` is. **Performance-neutral**:
the corpus median was 1.000× against an A/A floor spanning 0.816–1.029×. It is kept because it is
correct and removes waste, not because it is faster, which is the honest way to describe it.

## Allocation and build flags

### The system allocator stays

Evaluated 2026-08-26 after arenas and inline elements, when four programs still made 10.7–21.3× as
many allocations as idiomatic Rust. Both candidates were wired in as the *only* allocator, including the
runtime's own strings, lists, reference counts and the curated inline module:

| allocator | corpus loop ratio | peak RSS |
|---|---:|---:|
| mimalloc v3.4.5 (direct) | 1.021× | +24.2% median |
| rpmalloc v1.4.5 (direct) | 1.003× | +62.7% median |

Neither paid for its memory. snmalloc was not tested: its distinguishing features are cross-thread
frees and batching, and the corpus had neither. A concurrent allocation-heavy workload is the
prerequisite for asking that question.

### Programs build at `-O3`

`-O2` had been chosen over a note saying `-O3` landed within 0.98×–1.03× of it, "which is noise". That was
true when it was measured, with a compiler that could not vectorise a container loop. Re-measured over 31
alternating samples: `tokenization` 0.641× (36% faster), `knapsack` 0.973×, `convolution` 0.966×,
`mergesort` 0.957×, `prime_sieve` 1.037× (the one loss), for +16 bytes of suite binary and 0.56 s to 0.59 s
of compile time. The C++ arm builds at `-O3` and the Rust arm at `opt-level=3`, so an `-O2` Prismio had also
been compared against rivals at their highest setting. Lesson: a measurement recorded in a comment has a
lifetime, and the comment should name the compiler it was measured with.

### Code layout moves single workloads by 20% and cannot be tuned away

`bytecode_interpreter` read 19.2 ms and then 22.9 ms, reproducibly, when an unrelated function in the same
binary changed size and its own function was byte-identical and 64 bytes lower. Aligning wholesale only
moves the loss: `-align-all-functions=5` reads 1.065× over the suite and `=6` 1.024×; at 64 bytes
`bytecode_interpreter` improves to 0.85× while `edit_distance` regresses to 1.24×. Loop and branch-target
alignment trade the same way. Codegen stays at LLVM's defaults; compare function mnemonics with
`tools/fn_mnemonic_diff.py` and compare against a second run of the *same* compiler before believing a
single-workload move. `PRISMIO_LLVM_ARGS` is the measurement switch.

### Binary size and compile time

A closed executable makes everything but `main` internal and runs `globaldce` first, then optimises as one
module and lowers up to eight partitions in parallel, then links with `-dead_strip`. The benchmark suite
binary had carried 136 `str*` functions it never called and a 79 KB Unicode table because every function
was external. Two things follow. A new fast/slow split needs `cold` or `PRISMIO_NOINLINE`, or LLVM folds the slow half
back into the fast one (the map update path lost 1.28× and `quicksort` 1.13× until theirs were marked).
The mirror case needs `inline fn`: `Vec` index checks grew the map probe past LLVM's cost model, `key_value_update` read 1.13x and `mixed_map_removal` 1.10x, and marking `mapProbe` `inline` together with `__builtin_assume` for the table's two invariants measured 0.79x and 0.94x of the build before any check. And an earlier attempt to internalise everything but `main` (2026-09-05) was reverted because it made the
map update phase *worse*, 7.25 ms to 8.84 ms: half the probe inlined and nothing could combine the two
halves. That is why linkage changes are measured across the whole suite.

A cold build used to compile `lang_runtime.c` twice. Its `-O2` bitcode is kept for the rest of the build
now: cold builds fell to 0.804×–0.818× and the cold penalty of the inline runtime from 1.359× to 1.103×
(g1), with byte-identical executables.

## Loops and list access

### One range precondition per loop beats hoisting the header

A design study priced seven ways to compile a `Vec<Int>` loop against a raw C array, on the real list
layout (`knapsack`, min ns):

| design | ns | vs C |
|---|---:|---:|
| element-size test on every access | 505,000 | 2.89× |
| the state after the flat-set change | 309,000 | 1.77× |
| **hoist `(base, len)` into the preheader** (the plan on record) | 310,000 | 1.77× |
| per-iteration check that exits instead of yielding 0 | 252,000 | 1.44× |
| **one range precondition per loop, then unchecked access** | 176,000 | 1.01× |
| no checks at all (unsound; the ceiling) | 173,000 | 0.99× |

Hoisting the header was **worth nothing**. `data` is loaded only on the in-range path, a conditional load
LICM will not hoist; *remove the condition and LLVM hoists the pointer itself*. The shipped design proves
the index range once in the loop preheader (`src/ir/ranges.psm`) and emits unchecked accesses.

### The range guard must prove monotonicity

The first range guard reasoned in unbounded integers on a wrapping 32-bit `Int`, and was unsound twice:
`at = at + 2147483647` under `while (at < 3)` wraps negative with the condition still true and read memory
unchecked (SIGSEGV), and `at = at - 1` under `while (at < 3)` accepted a step in the wrong direction and
read adjacent heap. The guard now checks the step's operator against the condition and adds a conjunct
that the update cannot wrap. It also made `large_buffer_copy` 0.486× (16.41 ms to 7.97 ms), because the
tighter bound admitted a loop the loose one had to decline.

### A per-push inline fast path lost; the check moved to the preheader

Inlining the flat push at every call site (`elem_size == S && len < cap`, a store and a length bump)
measured 0.971× on g2 and **1.275× on g6**: `plan_orders` builds a fresh short-lived list per frame, so
nearly every push grows and the check is paid and almost never won. Gating it on loop depth did not
recover g6 (1.16×). The version that shipped proves `elem_size == S && cap - len >= trip_count *
pushes_per_iteration` **once in the preheader**: when it holds every push is a store with no test, and
when it does not, the ordinary loop runs unchanged for one comparison per loop *entry*. g6 measured
0.985×, and `prime_sieve` and `knapsack` 0.943× and 0.945×. A list from `list_new()` has capacity 0 and
fails the conjunct, so *the runtime guard is the profile* that had been asked for.

### A wider affine index matcher was correct and slower

A matcher that accepted `row * n + k` and `k * n + col` (the induction variable on the right of `+`, or
scaled) served three more index sites in `matrix_multiply` and measured slower on six benchmarks and
faster on none (`large_buffer_copy` 1.088×). Two hypotheses were refuted: making the guard cheaper changed
nothing (1.0003×), and removing the guard from `matrix_multiply` made it *slower* (1.0073×), so the guard
there is a net benefit of about 0.7%. The mechanism behind the 1.088× was **not isolated**; what is
established is the shape of the result. A guard is paid per loop entry and repaid per iteration, so a
trip-count estimate or a profile is what a wider matcher would need.

### Scoped alias metadata worked and did not move its benchmark

Tagging every list-header access `!alias.scope` and every element access `!noalias` of the same pair, and
marking the list constructors' return `noalias`, vectorised the two-list fill loop (4 to 31 vector
instructions, `len` out of memory). The fill phase measured 2.235 ms before and 2.198 ms after: the loop
was never instruction-bound. The change is kept for what it did buy, `prime_sieve` 0.906×. Each fact alone
moved nothing; both together were required.

### More alias facts change no loop

Measured 2026-11-11, while pricing a proposal for "regional permissions": borrows of disjoint parts
of one allocation (fields, index ranges), proved with Presburger arithmetic and lowered to scoped
alias metadata. The suite's IR was annotated by hand, one function at a time, and both arms were built the
same way (`opt` internalize, then `clang -O3`; the unmodified arm ran within 1% of the real build).

- **A scope per struct field** (`ecs_component_update`, the AoS half of `aos_vs_soa`): byte-identical
  machine code. Field accesses already carry struct-path TBAA, which separates the fields.
- **A scope per `Vec` variable** (all list elements share one scope today): `flat_bitset` lost its 20
  runtime overlap checks and 21% of its IR, `mergesort` 2 and the SoA loop 1. The same loops vectorised
  in both arms, and retired instructions did not move (18.70M against 18.73M for `flat_bitset`). A 3–6%
  wall-clock difference shrank to 3% against an identical-binary control, which is code layout.
- **The proposal's own shape**, a loop writing one range of a buffer while reading a disjoint one, does not
  occur in the suite. The closest loops, `knapsack` and SHA-256's message schedule, read and write
  overlapping ranges with a real dependence.

Affine accesses, the only ones such regions can describe, are exactly the ones LLVM can already guard
with a runtime overlap check, which is paid once per loop entry. So the ceiling of the whole idea is that
check plus code size, unless a loop exceeds the check's pointer budget.

### A float accumulator is an unordered reduction

Decided 2026-11-11, built for 0.3.0. A float local that a loop only updates as `x += e` or `x -= e` (and
the spelled-out forms), with `e` not reading `x`, may have its terms added in any grouping. The compiler
puts `reassoc` on exactly those adds, and on nothing else. C++ and Rust promise source order, so the same
naive loop stays sequential there:

| workload | vs C++ | vs Rust | `--strict-float` vs C++ |
|---|---:|---:|---:|
| `numerical_integration` | 0.51× | 0.52× | 1.00× |
| `float_sum` | 0.20× | 0.21× | 0.94× |
| `float_dot` | 0.33× | 0.37× | 0.91× |

`reassoc` on the accumulator alone measured the same as `reassoc nsz` on every float add in the function
(0.509× against 0.510×), so no other fast-math flag is set. The eight partial sums are as accurate as one
chain or better: −52 against −414 ulp on a 1M-term harmonic sum. The mechanism, the shapes it excludes
(Kahan summation, time-stepping) and the tests are in [Float loop reductions](/compiler/float-reductions).

### A call in a loop declines the guard, so a two-line helper cost 1.79×

`maxInt(a, b)` as a helper made `knapsack` take 9.44 ms against 5.59 ms for the branch it replaced (20 reps), with no
call surviving in the disassembly. The loss was decided in Prismio's own codegen, before LLVM ran:
`irFlatGuardCount` declined any loop containing a call it did not recognise, so the loop lost both guards
and the later inlining could not return them. `__builtin_max`, `__builtin_min` and `__builtin_abs` lower to
`llvm.smax`/`smin`/`abs` (5.04 ms), and a module pass now marks functions that call and index nothing so
that a loop calling one keeps its guards.

### Tagging struct-literal initialisers with struct-path TBAA cost 1.68×

Slice 2 of the TBAA work tagged field reads and assignments and the initialisers of struct literals.
Initialisers made g2 1.680× slower (27.522 ms to 46.235 ms). The shipped version tags reads and
assignments and **declines initialisers**, which costs nothing anywhere else. A named struct that shares an
extern signature with a raw `Ptr` keeps scalar tags, because a distinct base would turn Prismio's explicit
type-punning escape hatch into C strict aliasing.

### `vector_growth` is one modulo chain and, until 0.2.0, a call per push

The loop is a push plus `checksum = (checksum + value) % 1000000007`, four million times. Written in C and
ablated, the modulo alone is 9.128 ms in Prismio and 9.174 ms in C of a 10.8 ms benchmark: a loop-carried
`smull; asr; add; msub` chain of about eleven cycles per iteration, identical in all three languages. An
unsigned accumulator is *slower* (14.630 ms against 10.053), because a divisor near 2³⁰ needs a 33-bit magic
constant.

The push half was misread here before. Forcing the representation test true and dropping every bounds
check measured nothing (10.760 to 10.785 ms) because neither was the cost: **every push was an out-of-line
call to `list_push_inline_scalar_slow`.** A counted loop reserves its fill's final size before the first
iteration, but only when the push was the whole body; this body has three statements, so nothing was
reserved, the empty list failed the capacity guard, and the loop ran its unguarded copy. With the
reservation extended to any body whose pushes are statements of the body itself, and lowered to one exact
`list_reserve` instead of a doubling loop, the benchmark goes from 11.34 to 9.63 ms (0.85×, minima of 15
interleaved pairs) and peak RSS from 34.7 to 17.1 MB. `transient_allocation` moves 0.593 to 0.395 ms on the
same change: its fills were reserved before, but by ~20 doublings of an empty block.

**Rejected: a virtual-memory slab for growing vectors.** Reserving a 4 GiB `mmap` window per growing `Vec`,
so the base never moves and growth never copies, was priced in a C model of this loop before any of it was
built (one shot per process, minimum of nine): copy-growth 10.8 ms, `realloc` doubling 9.93, exact
reservation 9.74, the window 9.71, no store at all 9.10. Its ceiling is about 2% over `realloc` and nothing
over a reservation the compiler can already make from the trip count; the register-resident base it
promises is what the guarded loop already emits. It would also not port: a Windows `MEM_RESERVE` range does
not commit on first touch, and wasm32 and freestanding builds have no `mmap`.

The modulo is now one step too. `checksum` stays inside a remainder's range and so does `value`, so
their sum lies in `(-2M, 2M)`, where the remainder is a conditional add or subtract (see
[Remainders by a literal](/compiler/loop-guards#remainders-by-a-literal)): 9.67 to 4.06 ms, minima of
21 interleaved pairs, and 0.46× of C++ and 0.50× of Rust in the suite. Not one-sided: a range may
count down, so `value` is only known to lie in `(-997, 997)`. The one-sided form, where a sign is
known, measured 3.04 ms in C.

### Overflow stays defined; loops get the facts instead

Decided 2026-10-08. On the freestanding suite, which counts instructions exactly, the whole remaining
gap to C was C's undefined signed overflow: `quicksort` and `knapsack` were 11–12% behind,
`edit_distance` 5% and `heapsort` 2%. Making every signed `+ - *` `nsw` recovers all four, and it was
rejected as a language change, because the hosted suite shows no gain from it. What was built instead
gives LLVM the *facts* it was missing, and changes what no program means:

| | before | after | C |
|---|---:|---:|---:|
| `quicksort`: an unchecked access leaves its index in `[0, Int.MAX - 1]`, so the scan's `i + 1` cannot wrap | 11,304,368 | 9,991,296 | 10,096,384 |
| `knapsack`: the loop is versioned on `w >= 0`, read off `best[c - w]` | 5,690,512 | 3,139,600 | 5,122,624 |
| `edit_distance`: the rows are local arrays whose elements stay in `[0, 360600]`, so `min(a + 1, b + 1)` is `min(a, b) + 1` | 5,900,624 | 5,540,624 | 5,596,832 |

The obvious guard, `w != Int.MIN`, which keeps `c - 1` from wrapping, measured 6,259,472, **worse than
no guard**: `c` widened to 64 bits with `c - w` still computed in 32 costs a truncation and an extension
per access. And C's knapsack fell by 39% once the fact was written into it (`if (w < 0)
__builtin_unreachable();`), under `-fwrapv` too, so undefined overflow had never been what supplied
it. `edit_distance` needed a bound on what its arrays hold, which the counted loops around their
stores supply. `heapsort` (a recurrence in a loop condition, 1.02×) is the one row still behind and is
not listed in `docs/KNOWN_ISSUES.md`. *Later note (2026-12-08):* unrolling, measured after this entry, put `heapsort` ahead of C (0.977×) without the recurrence proof, see [The freestanding benchmark suite](/performance/freestanding-benchmarks). The other routes measured, among them `freeze`
semantics, `mustprogress` and `llvm.assume`, are in [Wrapping integers and tight
loops](/performance/wrapping-integers-and-tight-loops), with the prior art.

### A sieve is tiled by the compiler, and `Vec<Bool>` stays bytes

Decided 2026-10-14. A sieve's inner loop stores at a stride, so once the list is past L1 nearly
every store misses. Three remedies were measured as hand-written C first (M5, clang -O3, marking
loop only, against the plain loop):

| n | tiled, 64 KB windows | the plain loop with a 64-bit bound | bit-packed, tiled |
|---|---:|---:|---:|
| 100K | 2.03× | 2.03× | 0.21× |
| 400K | 2.52× | 1.29× | 0.24× |
| 10M | 3.11× | 1.18× | 0.33× |
| 100M | 7.83× | 1.04× | 1.06× |

The middle column is not about cache at all: the same loop, made countable, lets LLVM interleave
its stores four ways. On Prismio's IR the missing fact was `nsw` on the outer `p = p + 1`, which the
range guard now supplies from `p * p <= n` (`emitSquareBound`). Tiling is the rest, and is built
(`src/ir/tiling.psm`, [Stride tiling and square bounds](/compiler/stride-tiling)): whole sieve 1.18 to
0.70 ms at 10^6 and 339 to 80 ms at 10^8, level with the hand-tiled C; hosted `prime_sieve` 482 to
420 µs against C++'s 454.

**Bit-packing lost everywhere.** A byte store is one `strb`; clearing a bit is a load, a shift, a
`bic` and a store, and stores to one word serialise. The 8× smaller footprint only pays when the
untiled loop is DRAM-bound, which tiling removes. Packing would also have changed the layout of
every `Vec<Bool>` a function can receive and undone the byte representation that lets `memset` and
vectorised scans work. A packed bitset is a type a program asks for, not a layout chosen silently.

Two more results came out of making the tiled sweeps fast, both from
`-Rpass-analysis=loop-vectorize`. A counter read after its loop ("a value used outside the loop")
stops LLVM interleaving it, so the resume point is computed in closed form. And a step known
positive only from a dominating branch or an `llvm.assume` is not known positive to the analysis
that counts the loop; rebuilding it as `zext(trunc(s - 1)) + 1` gives it a range of [1, 2^32], and
the loop is counted.

### A bit test is split from its partner branch again on AArch64

Decided 2026-10-08. `ring_buffer` was level with C and 1.18× Rust on the freestanding suite, and the
three arms are the same program. Rust's IR, optimised by its own LLVM 22 and then compiled by
LLVM 23's `llc`, reproduced Prismio's and C's count exactly. So the difference was neither frontend:
LLVM 23's AArch64 backend gained a cost model (`aarch64-br-merging-*`) that lowers a branch on two
conditions as one branch on both, computed together. It merged even here:

| `if (((s >> 8) & 1) == 0 and head != tail)` | per iteration |
|---|---|
| merged (LLVM 23 default) | `ubfx; cmp; csinc; tbnz`, always 4 |
| split (LLVM 22, rustc) | `tbnz`, then `cmp; b.eq` only when the bit is clear |

`-aarch64-br-merging-cbz-tbnz-bias` already exists to favour splitting when one condition is a single
compare-and-branch. Raising it from 6 to 8 splits this shape, and of the settings that did (8, 12,
`ccmp-bias=0`, `base-cost=0` and never merging), it is the narrowest. The compiler passes it to LLVM
by default (`ensure_codegen_initialized` in `runtime/llvm-api-backend.c`):

| | before | after |
|---|---:|---:|
| `ring_buffer`, freestanding instructions | 4,429,696 | **3,753,472** (Rust's count; C 4,429,312) |
| other freestanding rows | | unchanged |
| hosted functions changed | | 11 of 140 |
| hosted time, geomean over 52 workloads | | 0.999 (identical-binary control 1.001) |
| compiling the compiler, cycles | | +0.1%, inside its spread |

The hosted timing is the one that decides it. Merging exists because on real cores one branch
can beat two, and an instruction count cannot see that. Interleaved against an identical copy on the
M5, the change is neutral, so the fewer instructions are kept. `PRISMIO_LLVM_ARGS` overrides it.

## Layout

### What each representation is worth, on g1's shape

Measured 2026-08-13 (200,000 records of 12 doubles, 200 frames, one step touching 6 of the 12 fields and
another touching 2), median of 7, in C against the runtime's real representation. It predates inline flat
list elements, so row A is what the compiler emitted *then*, and the ratios between rows are the durable
part:

| variant | median | vs A | what it needs |
|---|---:|---:|---|
| A. boxed AoS (a list of pointers to separate records) | 77.3 ms | 1.00× | nothing |
| B. boxed hot/cold | 71.1 ms | 0.92× | nothing |
| C. inline AoS | 66.8 ms | 0.86× | inline `Vec<T>` and views |
| D. inline hot/cold | 51.2 ms | 0.66× | inline `Vec<T>` and views |
| E. SoA | 27.4 ms | 0.35× | handles (a reference to one element is `(base, index)`) |
| F. chunked inline AoS | 73.5 ms | 0.95× | a growth policy |
| G. chunked inline hot/cold | 55.6 ms | 0.72× | a growth policy |

Four things to take from it. A hot/cold split pays on the *boxed* representation too (B/A 0.87× in a
repeated run), because shrinking the hot record from 96 to 72 bytes packs the allocator's blocks closer
together; the cost model had predicted neutral from its contiguity assumption, and was wrong. SoA is worth
2.5× over inline AoS with contiguity held constant (E/C 0.41×), so SoA is the larger half of the tuned
cross-language arms' lead. Chunked storage avoids the invalidation that makes inline lists need views, but
the index (`chunks[i >> 10][i & 1023]`) costs about 10% against flat storage, which eats two thirds of the
benefit on plain AoS and so makes chunking not worth doing alone; combined with a split it survives (0.72×
chunked against 0.66× flat), and that six-point gap is the real trade against building views. Finally, the
split is built and verified (`--verify` shows `released` rising by exactly the number of split objects, 0
violations), but a *linked* split reproduced the prize only weakly in the corpus: that run was on a contended
machine, four interleaved repeats of one pair spanned 0.958× to 1.061×, and the C benchmark's 0.87–0.89×
held at every size, so the remaining difference is the per-element `list_get` call the C code does not pay.

### The layout cost model needs a veto wherever an input is fabricated

Wired to codegen, the cost model chose two layouts that measurement rejected, and each had a nameable
missing input rather than a bad weight:

- `g3_scene_graph`'s `Node`, split 4/7 at a modelled cost of 12, ran **1.110×** (the worst regression in the
  corpus). `Node` has two inline `Transform` fields of 48 bytes, but the analysis sizes a struct-typed field
  from a registry that is empty at that point and answers 8. The model believed `Node` was 40 bytes; it is
  112.
- `g4_ecs_world`'s `World`, split 2/6, ran **1.042×**. `World` is a singleton, but the model prices every type
  as if there were 2²⁰ instances, so shaving it from 48 to 24 bytes crossed a cache-tier boundary and divided
  its modelled cost by six.

Both are now vetoes in `aif_layout_split_select`, and a third, *no type in `src/` is walked in container
order*, removed every split of the compiler's own types. Before it did, six of the compiler's sixteen types
split (`ASTNode` 3/15 among them) and the compiler still reached a warm and a cold fixpoint, byte-identical
across 88 programs: evidence that the transform is sound on the hardest program in the tree. The rule is
general: a model whose inputs are constants it made up ranks confidently and is wrong, and `argmin` over its
output inherits the error.

## Maps

### `key_value_update` was the hash, and four other things were not

The workload was the worst ratio in the suite (1.88× of C++, 1.21× of Rust). In C on the same keys, the
map's own design (an index table with dense insertion-order arrays) ties the best of four designs, and a
Swiss table loses because it gives up the sequential `keys[entry]` and `values[entry]` reads that
insertion-order iteration enjoys. Not responsible, each measured: the table design, bounds checks and the
representation test (7.220 to 7.386 ms with both removed), and the probe count (1.21 per lookup is what
random placement costs). Real but not fixable in the library: inlining is worth 2.6× in C and Prismio's
whole-program linkage cannot collect it (see the build-flags entry), and half of C's advantage is that its
map is a *stack value* (heap-allocating the same struct costs C 3.256 to 5.660 ms on the update phase),
which is a language-level question about value structs or escape analysis placing a non-escaping struct in a
frame.

What was: **a scrambling hash throws away locality.** The benchmark's keys are consecutive, as interned ids
and counters are; an avalanche mix scattered them across a 1 MB index table and made every probe a dependent
L2 access. With an identity hash the same C map ran 4.7× faster (6.877 to 1.469 ms). The identity is not
shippable (`i * 65536` takes 14,076 probes per lookup), so the shipped hash is `h ^ (h >>> 16)`, Java's
`HashMap` spread: the identity for every key below 2¹⁶, and robust on every family that is not built against
it. The one built against it, `i * 65537`, cancels the fold and lands every key in bucket 0 (7,078 probes
per lookup, 13 seconds against 25 ms), and that is what a struct hash that xors two equal 16-bit fields
produces. So **the table checks its own hash**: `mapRehash` measures the average displacement of the
entries it re-places and switches that map to the full MurmurHash3 finalizer (`keyStrengthen`) when the
average exceeds three; a good hash costs about 0.2 at that point, and the pathological family reaches three
by its ninth entry. A user's weak `impl Key` is defended the same way (`hash() -> 0` is legal), and the
trait's contract stays "equal keys hash equal". Result: `key_value_update` 10.495 to 4.948 ms (0.880× of
C++, 0.576× of Rust) and `hashmap_insert_lookup` 6.959 to 4.484 ms. A short String key's hash is mixed
inline by `__builtin_string_hash`; the inline and runtime halves must answer identically because a five-byte
view and a five-byte inline string are the same key, and `test_147` pins every length across the boundary.

### A `Hasher` costs nothing, and a set that owns its keys is not worth its API

The HashMap review asked for two things behind a measurement: a `Hash`/`Hasher` split in place of `Key.hash` folded by hand, and a
`HashSet<K: Hash + Eq>` that owns its keys so `get` and `take` hand back the stored object. Measured 2026-11-14.

**The state argument is free.** One million three-field keys hashed and counted into a 2^20-bucket table, five passes (best of seven):
6 ms folded by hand, 6 ms through a concrete `Hasher` threaded with `inout`, 6 ms through a generic `K: Hash`. The `Hasher` is a struct that
does not escape, so it is not allocated and the calls inline. End to end, a `HashMap` of 360,000 two-field keys, built and then read
1,800,000 times: 51 ms with a hand-written `Key.hash`, 51 ms with `hashOf`. Folding each word in as `state * 31 + mix(word)` from a state
of zero leaves a single word as `mix(word)`, so `hashOf(7)` is `keyMixInt(7)` and the identity locality below 2^16 is untouched.
Built, additive: `Hasher`, `Hash`, `hashOf` in `std/core/key.psm`; `Key` is unchanged.

**Owning the keys saves one allocation per insert and nothing else the language can express.** Moving an owned `String` into a container
through a `sink` parameter works (0 leaked, 0 violations), and against copying it in, 300,000 inserts of a 33-byte key cost 1.5 ms
against 3 ms: about 4 ns an insert, under a tenth of the hash and probe an insert already pays. The other half of the idea, `get`
returning the stored object so two holders share it, is not a smaller version of that: it is shared ownership, and a reader that returns a
view of a column element is exactly what `src/ir/columns.psm` refuses to prove closed. Dropping `Copy` from `HashSet`'s bound would also
remove the set algebra, `get` and `take`, which copy keys, or move them to free functions. Not built: a breaking bound change for 4 ns.

## Concurrency

### A lock per message was the pipeline's cost

`graph_churn_transfer`'s stages spent 211 of about 700 samples in `psynch_mutexwait` and `psynch_mutexdrop`. Spinning in
front of that lock gave 0.58x there and 7.6x on `channel_pipeline`: a small message then contends for the lock every time. The
channel is now Vyukov's bounded queue with the stamp beside the message, and sleeping only behind the lock:
28.66 to 14.77 ms wall, 68.2 to 45.4 ms CPU, 0.51x of C++ and 0.62x of Rust. Keeping the stamps in an array of their own
was 3.43 ms on `channel_pipeline` against 2.82 in the slot. A capacity of 1 needs doubled stamps, since `pos + 1` otherwise means both
"full for this receiver" and "empty for the next sender".

That ring alone left `channel_pipeline` at 2.9 ms, with three cores busy throughout. A look at a slot not ready takes its cache
line from the side about to write it, so leaving it alone lets a batch build: in a C model 2.52 ms with no pause, 1.19 at 32 `isb`,
0.82 at 128, 1.02 at 256, against Rust's 2.20. Padding the slots changed nothing. The pause is two spins a slot up to 128, since a fixed
128 made a capacity-1 ping-pong 5x slower. `channel_pipeline` is 0.533 ms (0.18x of C++, 0.24x of Rust), with half the CPU of the
mutex ring, and a 20,000-round ping-pong 85.6 to 7.7 ms against Rust's 70.

### Plain-data channels copy through the ring

A channel whose element is a struct of `Int`, `Float`, `Bool` and `Char` fields sends by `chan_send_copy` /
`chan_recv_copy` over a byte ring instead of boxing each message. `channel_pipeline` went from 1.63× to
0.92× of C++; the suite binary's stage time from 4.002 ms to 2.606 ms (0.651×); a standalone three-stage
pipeline of 5M messages from 1.025 s to 0.646 s against C++'s 0.688 s; and the verify ledger of 1M messages
from 2,000,001 allocations to 1. A generator that overflowed `Int` made the C++ arm's overflow undefined and
the checksums differ, which is why the benchmark bounds it.

### An SPSC ring would not have closed the g9 gap

The topology claim was correct (four job channels each created once, shared once and sent to from one thread)
but did not explain the 4.7 µs per frame gap (Prismio 40.7 µs, Rust 36.0 µs, of roughly 27 µs of serial
arithmetic). Spinning before blocking on the condvar was added to both ends and measured 0.995×. The
heap-object messages are nine allocations a frame, under 1 µs. An SPSC ring replaces an *uncontended*
mutex: tens of nanoseconds, a few hundred a frame, about a tenth of the gap. The 4.7 µs is **unattributed**;
the untested candidates are the genuinely contended `results` channel, thread placement on a machine with two
core types, and the per-frame clock reads.

## Dependent chains

### A remainder by `2^k - 1` on a chain is a fold, and only with a bound

`graph_churn_*` advance MINSTD, `seed = seed * 48271 % 2147483647`, three times a step. LLVM lowers the remainder through
the constant's reciprocal (multiply-high, shifts, multiply-subtract): nine dependent cycles unsigned, eleven signed. For
`C = 2^k - 1` and `0 <= x < C * 2^k`, `(x & C) + (x >> k)` and one conditional subtract is exact and four cycles. Landed (the
pass was `MersenneRemainder` in `runtime/llvm_bridge.cpp`; that name no longer exists, and the Mersenne form is lowered in `src/ir/residues.psm`): `graph_churn_single` 17.6 to 14.9 ms (0.84x of C++), `graph_churn_alloc`
28.7 to 24.8 ms (0.70x), and 3 to 8% on five other benchmarks with the same modulus, checksums equal.

Two things were learned on the way. The bound has to be proved or checked: writing the fold by hand with `if (r >= M)` ran at
0.875x but is exact only because that seed domain cannot reach `r == 2M`. And a guarded version whose slow arm stays inline
is worth nothing (`alloc` 0.977x instead of 0.859x): the backend if-converts the diamond into selects that compute both
sides, so the original remainder lives in a `cold noinline` helper, which a call keeps from being speculated.

Rejected in the same pass: a `range(0, INT_MAX)` parameter attribute for functions every caller passes non-negative values to
(sound, but a `0..<n` loop with a run-time `n` may descend, so the counter is not provably non-negative), and a single
thread-local read in the slab's `slab_cache()` (1.004-1.007x: the two `tlv_get_addr` calls are not the cost).

Not done, for lack of a fact the compiler has no way to know: deferring the `% 1000000007` in `graph_bfs`'s checksum chain and
keeping the queue's header in registers. A C model of the loop is 538 us as written, 443 with the sum deferred and 280 with
both (`docs/GRAPH_CHURN_FINDINGS.md`, "Missing features").

### What `graph_bfs`'s chain needed was a fact the program already states

*Added 2026-11-04, and it supersedes the "not done" above: no new language feature was needed.* The queue's values are bounded
because the program says so: every `next` pushed was first a checked index into `seen`, and a check that passed is a fact. So
a local `Vec`'s contents are followed as a local array's are (`ir/contents.psm`), a checked access narrows its index, and
`let x = node % width` ties `x` to `node`, so `x + 1 < width` says `node + 1` is in range. The checksum's `smull; asr; add; msub`
becomes `add; cmp; csel`, four bounds checks go, and `node % width` is unsigned. In a C model the remainder chain is the
difference between 0.61 and 0.28 ms, and nothing else shows until it is gone.

Then the length is the chain: `str` and a reload of the same word per push, because the grow call may change it.
`ListHeaderPromotion` (`runtime/llvm_bridge.cpp`) takes apart the header of a list whose pointer goes only to field accesses and
to calls that do not keep it, writing back before a call and reading after one that can change it. It also folds the element
size a list is born with, deleting every flat guard and boxed loop copy: the suite binary went 259.7 to 210.3 KB. `graph_bfs`
ended at 0.58x of C++, 0.59x of Rust.

`mersenneForm` does at the source level what the LLVM pass above did, with a return range in place of a
guard, and with no sign needed: below zero the step's threshold is 1 rather than `m`. Where the frontend cannot bound a
dividend, it leaves the remainder alone.

### A step behind a branch is a trade, and it was taken

A `%` reduced to a step is cheap enough for SimplifyCFG to speculate. `branch_mispredict`, whose update sits behind an
unpredictable branch, went to 0.36x. `prime_sieve`, whose `sum` update is rare and predicted, went from 0.41 to 0.50 ms. Keeping the
step off conditional paths restored the sieve and put `branch_mispredict` back at 0.75x, so the rule was removed.

### Rejected: a guess that a remainder function stays non-negative

A round over the whole program can check it inductively, and it does prove `benchRandom`. Dijkstra moved 1% (442 to 438 us):
on a cold, one-shot run the unsigned chain buys nothing the warm loop promised (3.4 to 2.7 ns a step), and one
`s.val = benchRandom(s.val)` stops the proof for the whole suite, since a field has no fact.

## Where the raw data went

The dated session records and their raw samples were removed from the working tree on 2026-10-07. They are
in Git history at `c9f71ef`:

```bash
git show c9f71ef:aif/evidence/RESULTS-int-width.md
git ls-tree -r --name-only c9f71ef aif/evidence | head
```

Comments in the compiler and runtime that cite `aif/evidence/RESULTS-<name>.md` name a file in that tree.
