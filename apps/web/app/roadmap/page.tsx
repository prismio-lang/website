import React from "react";
import Link from "next/link";
import {ArrowRight, ArrowUpRight} from "lucide-react";
import HeaderMain from "@/components/HeaderMain";
import FooterMain from "@prismio/ui/FooterMain";
import {PRISMIO_VERSION} from "@prismio/utils";
import {getBenchmarkDataset} from "@/lib/benchmarks";
import {pageMetadata} from "@/lib/seo";

export const metadata = pageMetadata({
    title: "Prismio Roadmap — Compiler, Runtime, and Language Development",
    description: "What Prismio can do today, what is experimental, and what is not there yet, plus what the next release is for.",
    path: "/roadmap",
});

/** When this page was last checked against the feature table in the docs. */
const CHECKED = "10 Dec 2026";

const KNOWN_ISSUES = "https://github.com/prismio-lang/prismio/blob/main/docs/KNOWN_ISSUES.md";

const WORKS_TODAY = [
    {
        area: "Compiler and tooling",
        items: [
            {
                title: "Self-hosted on five platforms",
                detail: "Written in Prismio, built and tested in CI on macOS arm64 and on Linux and Windows, x64 and ARM64. It cross-compiles with `--target`.",
            },
            {
                title: "Language server and formatter",
                detail: "`prismio lsp` serves diagnostics, hover, completion, and go to definition. `prismio fmt` formats source and `build.ums`.",
            },
            {
                title: "Projects and C interop",
                detail: "`build.ums` with named profiles, a lockfile, path dependencies, and native C sources. C functions, variadic ones included, are called directly.",
            },
        ],
    },
    {
        area: "Language",
        items: [
            {
                title: "A practical core",
                detail: "Structs, tuples, enums, `T?` and `Result` with `?`, `if` and `match` as values, traits, generics, closures, `fn(A) -> R` values, operators, `@derive`, and integers of any width.",
            },
            {
                title: "Checked indexing and slices",
                detail: "Every index into a `[T]` is bounds-checked and a `Slice` cannot outlive what it views. `@unchecked` and `unsafe { }` turn the check off for one scope.",
            },
            {
                title: "Tests in the language",
                detail: "`prismio test` runs each `@test` in a process of its own, and `@expect` states the diagnostic a program must be refused with.",
            },
        ],
    },
    {
        area: "Library and runtime",
        items: [
            {
                title: "Collections and text",
                detail: "`Vec`, `HashMap`, `HashSet`, lazy iterators, slices, fixed-size arrays, strings, and a `StringBuilder`.",
            },
            {
                title: "A standard library",
                detail: "Files, input, time, math, random numbers, JSON, terminal colours, process access, and polling several descriptors at once.",
            },
            {
                title: "Channels between threads",
                detail: "Typed channels with blocking send and receive. Plain data is copied across, not boxed.",
            },
        ],
    },
];

const EXPERIMENTAL = [
    {
        title: "Ownership checks and memory placement",
        detail: "The compiler enforces moves and borrows and decides where each allocation lives, and it can explain why. The rules and their cost model can still change.",
    },
    {
        title: "Typed pointers and raw memory",
        detail: "`Ptr<T>`, volatile access, and pointer atomics in `std.sys` work, but they have known safety holes and inconsistencies. Closing them is the main work planned for 0.4.0.",
    },
    {
        title: "Tasks and async",
        detail: "`spawn`, `join`, and `Task<R>` run work on native threads. `async fn`, `Future<T>`, `await`, and `scope { }` build on them, and a task is still an operating-system thread.",
    },
    {
        title: "Freestanding programs and system calls",
        detail: "`--freestanding` links no C library and no startup files, `std.sys` calls the kernel directly, and `linux { }`, `macos { }` and `windows { }` blocks choose code per target. Small kernels boot under QEMU on AArch64 and 32-bit x86 in the project's tests.",
    },
    {
        title: "Data layout views",
        detail: "You can ask for an array-of-structs or struct-of-arrays view of your data.",
    },
];

const NOT_YET = [
    {
        area: "Standard library",
        items: [
            "Networking (sockets)",
            "Regular expressions",
            "More collections: deque, linked list, sorted map, priority queue",
            "Calendar dates, time zones, and timers",
            "Memory-mapped files",
            "The standard traits for `Int<N>`, `F16` and `BF16`",
        ],
    },
    {
        area: "Language",
        items: [
            "An `await` that gives its thread back to a scheduler",
            "Mutexes and other safe synchronization types (raw pointer atomics exist)",
            "`select` over channels, and non-blocking send and receive",
            "`break` with a value, and a `Never` return type",
            "Fixed-length array parameters and chunked `Vec<T, N>`",
            "Exceptions, macros, and user-written lifetimes",
        ],
    },
    {
        area: "Tooling",
        items: [
            "A linter",
            "A package registry with version solving",
            "Importing modules from a dependency by path",
            "C++ sources and library targets in the manifest",
        ],
    },
    {
        area: "Performance and platforms",
        items: [
            "Explicit SIMD vector types",
            "Custom allocators for containers",
            "A work-stealing thread pool",
            "Android and iOS toolchains",
        ],
    },
];

function renderCode(text: string) {
    return text.split("`").map((part, i) =>
        i % 2 === 1 ? (
            <code key={i} className="font-mono text-[0.9em] text-indigo-300">
                {part}
            </code>
        ) : (
            part
        ),
    );
}

const CARD = "rounded-3xl border border-white/[0.08] bg-[#0c0c0e]/70 backdrop-blur-xl";

const LINK = "inline-flex items-center gap-1.5 text-sm font-medium text-indigo-300 transition-colors hover:text-indigo-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 max-md:min-h-11 max-md:text-base";

export default function RoadmapPage() {
    const {stats} = getBenchmarkDataset();

    return (
        <div className="relative min-h-screen overflow-x-hidden bg-[#070709] text-white selection:bg-indigo-500/30 selection:text-white">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[52rem] bg-[radial-gradient(ellipse_at_68%_8%,rgba(67,56,202,0.18),transparent_54%)]"/>

            <HeaderMain/>

            <main className="relative z-10 mx-auto max-w-7xl px-6 py-20 md:py-28 max-md:px-5 max-md:pb-16 max-md:pt-12">
                {/* Hero */}
                <section className="grid items-end gap-12 border-b border-white/[0.1] pb-20 lg:grid-cols-12 lg:gap-16 max-md:gap-8 max-md:pb-14">
                    <div className="lg:col-span-8">
                        <h1 className="max-w-4xl text-4xl font-semibold leading-[1.05] tracking-[-0.04em] text-white sm:text-5xl md:text-6xl">
                            What works today, and <br className="max-sm:hidden"/><span className="text-sky-300">what doesn&apos;t yet.</span>
                        </h1>
                        <p className="mt-8 max-w-2xl text-base leading-8 text-zinc-300 sm:text-lg">
                            Prismio is in active development. This isn&apos;t a release calendar: it lists what the
                            compiler does today, what is experimental, and what is not there yet.
                        </p>
                    </div>

                    <div className="lg:col-span-4">
                        <dl className="divide-y divide-white/[0.1] border-y border-white/[0.1] text-sm">
                            <div className="flex items-baseline justify-between gap-4 py-3">
                                <dt className="text-zinc-400">Version</dt>
                                <dd className="font-mono text-indigo-300">{PRISMIO_VERSION}</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-4 py-3">
                                <dt className="text-zinc-400">Next release</dt>
                                <dd className="font-mono text-zinc-200">0.4.0 · no date yet</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-4 py-3">
                                <dt className="text-zinc-400">Checked</dt>
                                <dd className="font-mono text-zinc-200">{CHECKED}</dd>
                            </div>
                        </dl>
                        <div className="mt-4 flex flex-col items-start gap-1 max-md:mt-2">
                            <a href="https://docs.prismio.org/roadmap" target="_blank" rel="noopener noreferrer" className={LINK}>
                                Full feature-by-feature table
                                <ArrowUpRight size={14}/>
                            </a>
                            <a href={KNOWN_ISSUES} target="_blank" rel="noopener noreferrer" className={LINK}>
                                Known issues
                                <ArrowUpRight size={14}/>
                            </a>
                        </div>
                    </div>
                </section>

                {/* Works today */}
                <section className="border-b border-white/[0.1] py-24 max-md:py-16" aria-labelledby="works-heading">
                    <div className="max-w-3xl">
                        <h2 id="works-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                            Works today.
                        </h2>
                        <p className="mt-4 text-base leading-7 text-zinc-400">
                            These are in {PRISMIO_VERSION}.{" "}
                            <Link href="/releases/0.3.0" className="font-medium text-indigo-300 hover:text-indigo-200">
                                What changed in 0.3
                            </Link>
                        </p>
                    </div>

                    <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-3 max-lg:md:grid-cols-2 max-md:mt-8 max-md:gap-y-10">
                        {WORKS_TODAY.map((group) => (
                            <div key={group.area} className="border-t border-white/[0.1] pt-5">
                                <h3 className="font-mono text-sm font-semibold text-emerald-300">{group.area}</h3>
                                <ul className="mt-6 space-y-7">
                                    {group.items.map((item) => (
                                        <li key={item.title}>
                                            <h4 className="text-base font-semibold text-white">{item.title}</h4>
                                            <p className="mt-1.5 text-sm leading-6 text-zinc-400 max-md:text-base max-md:leading-7">{renderCode(item.detail)}</p>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Experimental */}
                <section className="border-b border-white/[0.1] py-24 max-md:py-16" aria-labelledby="experimental-heading">
                    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16 max-md:gap-8">
                        <div className="lg:col-span-4">
                            <h2 id="experimental-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                                Experimental.
                            </h2>
                            <p className="mt-4 text-sm leading-7 text-zinc-400 max-md:text-base">
                                These work, but they are new. Expect changes and rough edges.
                            </p>
                        </div>

                        <ul className="divide-y divide-white/[0.1] lg:col-span-8">
                            {EXPERIMENTAL.map((item) => (
                                <li key={item.title} className="py-5">
                                    <h3 className="text-base font-semibold text-white">{item.title}</h3>
                                    <p className="mt-1 text-sm leading-6 text-zinc-400 max-md:text-base max-md:leading-7">{renderCode(item.detail)}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                {/* Not yet */}
                <section className="border-b border-white/[0.1] py-24 max-md:py-16" aria-labelledby="notyet-heading">
                    <div className="max-w-3xl">
                        <h2 id="notyet-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                            Not yet.
                        </h2>
                        <p className="mt-4 text-base leading-7 text-zinc-400">
                            Missing is not the same as scheduled. Listing these is not a promise of when, or in what order, they will arrive.
                        </p>
                    </div>

                    <div className="mt-12 grid gap-x-16 gap-y-12 md:grid-cols-2 max-md:mt-8 max-md:gap-y-8">
                        {NOT_YET.map((group) => (
                            <div key={group.area} className="border-t border-white/[0.1] pt-5">
                                <h3 className="font-mono text-sm font-semibold text-amber-200">{group.area}</h3>
                                <ul className="mt-4 space-y-3">
                                    {group.items.map((item) => (
                                        <li key={item} className="flex gap-3 text-sm leading-6 text-zinc-300 max-md:text-base max-md:leading-7">
                                            <span aria-hidden className="mt-3 h-px w-3 shrink-0 bg-amber-200"/>
                                            <span>{renderCode(item)}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>

                    <p className="mt-10 text-sm leading-7 text-zinc-400 max-md:text-base">
                        The benchmark suite shows the same gaps from the other side: {stats.unsupported} workloads
                        are listed as not measured instead of being faked.{" "}
                        <Link href="/benchmarks" className="inline-flex items-center gap-1 font-medium text-indigo-300 transition-colors hover:text-indigo-200 max-md:min-h-11">
                            See the benchmark coverage
                            <ArrowRight size={14}/>
                        </Link>
                    </p>
                </section>

                {/* Blocked */}
                <section className="pt-24 max-md:pt-16" aria-labelledby="blocked-heading">
                    <div className={`${CARD} grid gap-6 border-rose-500/20 p-8 md:grid-cols-12 md:gap-10 md:p-10 max-md:gap-3 max-md:p-6`}>
                        <div className="md:col-span-4">
                            <p className="font-mono text-xs uppercase tracking-[0.14em] text-rose-300">Blocked</p>
                            <h2 id="blocked-heading" className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-white">
                                WebAssembly
                            </h2>
                        </div>
                        <p className="text-sm leading-7 text-zinc-400 md:col-span-8 max-md:text-base">
                            Prismio can emit WebAssembly code, but there is no C library for the WebAssembly target to
                            build the runtime against, so a working build can&apos;t be produced from this repository
                            yet. It is blocked, not in progress. Cross-compiling to other targets works.
                        </p>
                    </div>

                    <p className="mt-14 text-sm text-zinc-400 max-md:mt-10 max-md:text-base">
                        Want to help with any of this?{" "}
                        <Link href="/community" className="inline-flex items-center gap-1 font-medium text-indigo-300 transition-colors hover:text-indigo-200 max-md:min-h-11">
                            Start at the community page
                            <ArrowRight size={14}/>
                        </Link>
                    </p>
                </section>
            </main>

            <FooterMain/>
        </div>
    );
}
