import React from "react";
import Link from "next/link";
import {ArrowRight, ArrowUpRight, BookOpen, Terminal as TerminalIcon} from "lucide-react";
import HeaderMain from "@/components/HeaderMain";
import FooterMain from "@prismio/ui/FooterMain";
import {PRISMIO_VERSION} from "@prismio/utils";
import {pageMetadata} from "@/lib/seo";

export const metadata = pageMetadata({
    title: "About Prismio — LLVM, AIF, Ownership, and C Interoperability",
    description: "What Prismio is, how its compiler places allocations, what works in 0.3, what doesn't yet, and how the project is run.",
    path: "/about",
});

const VITALS = [
    {label: "Version", value: PRISMIO_VERSION},
    {label: "Compiler", value: "Self-hosted"},
    {label: "Backend", value: "LLVM 23"},
    {label: "Platforms", value: "macOS · Linux · Windows"},
    {label: "License", value: "Apache-2.0"},
];

/** Real `prismio aif` output for three functions, shortened to the fields the page shows. */
const SITES = [
    {fn: "fn origin() -> Int", code: "let p = Point { x: 3, y: 4 }", tier: "stack", reason: "small value does not escape"},
    {fn: "fn names() -> Vec<String>", code: "let mut out: Vec<String> = []", tier: "unique heap", reason: "returned to the caller"},
    {fn: "fn chain() -> Int", code: "let n = Node { value: 1, next: none }", tier: "stack", reason: "small value does not escape"},
];

const CAPABILITIES = [
    {
        term: "Memory placement",
        copy: "Each allocation goes to stack, arena, scoped, unique, shared, cycle-managed or cross-thread storage. Experimental.",
    },
    {
        term: "Checked access",
        copy: "Indexes are bounds-checked, slices cannot outlive their data, and `--verify` catches use after free.",
    },
    {
        term: "Native code",
        copy: "Typed AST to LLVM IR to a native binary, with DWARF, cross-compilation and no-OS builds.",
    },
    {
        term: "Async and channels",
        copy: "Futures, scoped tasks and typed channels over native threads. There is no scheduler yet.",
    },
    {
        term: "Direct C calls",
        copy: "Declare C functions and say who owns what. No headers, no generated bindings.",
    },
    {
        term: "One toolchain",
        copy: "Manifest, language server, formatter and test runner in a single binary.",
    },
];

const MISSING = [
    "Manual memory is being reworked: typed pointers and raw memory have known safety holes, to be closed in 0.4.0",
    "A stable AIF tier contract, and stable diagnostic codes",
    "An `await` that gives its thread back, mutexes, and task cancellation",
    "A formally proven borrow checker",
];

const COMMITMENTS = [
    {title: "Open source", copy: "Compiler, library and benchmarks, under Apache-2.0."},
    {title: "Issue first", copy: "Large changes start as a GitHub issue."},
    {title: "Losses get published", copy: "Benchmarks report the workloads Prismio loses."},
];

const LINKS = [
    {href: "/team", label: "Team", hint: "The people behind it"},
    {href: "/community", label: "Community", hint: "Discord, issues, contributing"},
    {href: "/roadmap", label: "Roadmap", hint: "What works, what doesn't yet"},
    {href: "/benchmarks", label: "Benchmarks", hint: "Against C++ and Rust"},
];

const TEXT_LINK = "inline-flex items-center gap-2 text-sm font-semibold text-indigo-300 transition-colors hover:text-indigo-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 max-md:min-h-11 max-md:text-base";

export default function AboutPage() {
    return (
        <div className="relative min-h-screen bg-[#070709] text-white selection:bg-indigo-500/30 selection:text-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[52rem] bg-[radial-gradient(ellipse_at_70%_10%,rgba(67,56,202,0.16),transparent_52%)]" />

            <HeaderMain />

            <main className="relative z-10 mx-auto max-w-7xl px-6 pb-28 pt-20 md:pt-28 max-md:px-5 max-md:pb-16 max-md:pt-12">
                {/* Hero */}
                <section className="grid items-center gap-14 pb-28 lg:grid-cols-12 lg:gap-16 max-md:gap-10 max-md:pb-16">
                    <div className="lg:col-span-7">
                        <h1 className="max-w-3xl text-3xl font-semibold leading-[1.04] tracking-[-0.04em] text-white sm:text-3xl md:text-2xl lg:text-[3rem]">
                            A systems language where the compiler places your memory and{" "}
                            <span className="text-sky-300">shows its work.</span>
                        </h1>

                        <p className="mt-8 max-w-xl text-base leading-8 text-zinc-300 sm:text-lg">
                            Prismio compiles to native code through LLVM. No lifetime annotations and no tracing
                            collector: the compiler infers where each allocation lives and explains the choice.
                        </p>

                        <div className="mt-9 flex flex-wrap gap-3 max-sm:flex-col">
                            <Link
                                href="/install"
                                className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black transition-colors hover:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 max-md:h-12 max-md:justify-center max-md:text-base"
                            >
                                <TerminalIcon size={16} />
                                Install Prismio
                            </Link>
                            <a
                                href="https://docs.prismio.org"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-5 text-sm font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 max-md:h-12 max-md:justify-center max-md:text-base"
                            >
                                <BookOpen size={16} />
                                Read the docs
                                <ArrowUpRight size={14} className="opacity-60" />
                            </a>
                        </div>
                    </div>

                    {/* The compiler's decisions, as `prismio aif` prints them. */}
                    <figure className="overflow-hidden rounded-xl bg-[#06070a] ring-1 ring-white/[0.08] lg:col-span-5" aria-label="prismio aif output for three functions">
                        <div className="border-b border-white/[0.07] px-5 py-3 font-mono text-xs text-zinc-500">$ prismio aif main.psm</div>
                        <ol className="font-mono text-[12px] leading-6 sm:text-[13px]">
                            {SITES.map((site, i) => (
                                <li
                                    key={site.fn}
                                    style={{"--i": i} as React.CSSProperties}
                                    className="decision-in border-b border-white/[0.06] px-5 py-4 last:border-b-0"
                                >
                                    <div className="text-zinc-500">{site.fn}</div>
                                    <div className="pl-4 text-zinc-100">{site.code}</div>
                                    <div className="mt-1.5 pl-4">
                                        <span aria-hidden className="mr-2 text-zinc-600">→</span>
                                        <span className={site.tier === "stack" ? "text-emerald-300" : "text-sky-300"}>{site.tier}</span>
                                        <span className="text-zinc-500">  ·  {site.reason}</span>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </figure>
                </section>

                {/* The claim, set large */}
                <section className="border-t border-white/[0.1] py-28 max-md:py-16" aria-labelledby="why-heading">
                    <h2 id="why-heading" className="max-w-5xl text-4xl font-semibold leading-[1.08] tracking-[-0.035em] text-zinc-500 sm:text-5xl md:text-6xl">
                        You free it. You prove it. A collector pays for it.{" "}
                        <span className="text-white">The compiler decides, and writes down why.</span>
                    </h2>
                    <p className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm leading-6 text-zinc-400 max-md:text-base">
                        <span>AIF is experimental in {PRISMIO_VERSION}, and its rules can still change.</span>
                        <Link href="/benchmarks" className={TEXT_LINK}>
                            See how it measures up
                            <ArrowRight size={15} />
                        </Link>
                    </p>
                </section>

                {/* What works */}
                <section className="border-t border-white/[0.1] py-24 max-md:py-16" aria-labelledby="does-heading">
                    <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
                        <h2 id="does-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
                            What it does today.
                        </h2>

                        <dl className="divide-y divide-white/[0.1] lg:col-span-8">
                            {CAPABILITIES.map(({term, copy}) => (
                                <div key={term} className="group grid gap-2 py-7 first:pt-0 sm:grid-cols-[13rem_1fr] sm:gap-10">
                                    <dt className="text-xl font-semibold tracking-[-0.02em] text-white transition-colors group-hover:text-indigo-200">{term}</dt>
                                    <dd className="max-w-xl text-base leading-7 text-zinc-400">{renderCode(copy)}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </section>

                {/* What doesn't */}
                <section className="border-t border-white/[0.1] py-24 max-md:py-16" aria-labelledby="limits-heading">
                    <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
                        <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
                            <h2 id="limits-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                                What it doesn&apos;t do yet.
                            </h2>
                            <p className="mt-4 text-sm leading-7 text-zinc-400 max-md:text-base">
                                If you need any of these, {PRISMIO_VERSION} isn&apos;t ready for you.
                            </p>
                        </div>

                        <div className="lg:col-span-8">
                            <ul className="space-y-5">
                                {MISSING.map((item) => (
                                    <li key={item} className="flex gap-4 text-base leading-7 text-zinc-300">
                                        <span aria-hidden className="mt-3.5 h-px w-4 shrink-0 bg-amber-200" />
                                        <span>{renderCode(item)}</span>
                                    </li>
                                ))}
                            </ul>
                            <Link href="/roadmap" className={`${TEXT_LINK} mt-8`}>
                                The full list is on the roadmap
                                <ArrowRight size={15} />
                            </Link>
                        </div>
                    </div>
                </section>

                {/* How it's run */}
                <section id="stewardship" className="border-t border-white/[0.1] pt-24 max-md:pt-16" aria-labelledby="run-heading">
                    <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
                        <h2 id="run-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl lg:col-span-4">
                            How it&apos;s run.
                        </h2>

                        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-3 lg:col-span-8">
                            {COMMITMENTS.map(({title, copy}) => (
                                <div key={title}>
                                    <dt className="text-lg font-semibold text-white">{title}</dt>
                                    <dd className="mt-2 text-sm leading-6 text-zinc-400 max-md:text-base max-md:leading-7">{copy}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>

                    <nav aria-label="About the project" className="mt-20 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4 max-md:mt-12">
                        {LINKS.map(({href, label, hint}) => (
                            <Link
                                key={href}
                                href={href}
                                className="group flex items-center justify-between gap-3 border-t border-white/[0.1] pt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 max-md:min-h-11"
                            >
                                <span>
                                    <span className="block text-sm font-semibold text-white transition-colors group-hover:text-indigo-200">{label}</span>
                                    <span className="mt-0.5 block text-xs text-zinc-400 max-md:text-sm">{hint}</span>
                                </span>
                                <ArrowRight size={16} className="shrink-0 text-zinc-500 transition-all group-hover:translate-x-0.5 group-hover:text-white" />
                            </Link>
                        ))}
                    </nav>
                </section>
            </main>

            <FooterMain />
        </div>
    );
}

/** Render `backtick` spans as inline code. */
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
