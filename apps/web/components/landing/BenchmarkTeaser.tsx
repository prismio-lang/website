import React from 'react';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import {getBenchmarkDataset} from '@/lib/benchmarks';
import ArchitectureNote from '@/components/ArchitectureNote';

export default function BenchmarkTeaser() {
    const data = getBenchmarkDataset();
    const {stats, runs} = data;
    const compared = stats.implemented - stats.eliminated;

    const arms = [
        {
            key: 'cpp',
            label: 'vs C++',
            detail: 'Clang++ -O3',
            tone: 'text-sky-300',
            dot: 'bg-sky-400',
            geomean: stats.cppGeomean,
            speedupPct: stats.cppSpeedupPct,
            wins: stats.winsVsCpp,
            parity: stats.parityVsCpp,
            losses: stats.lossesVsCpp,
        },
        {
            key: 'rust',
            label: 'vs Rust',
            detail: 'rustc opt-level 3',
            tone: 'text-orange-300',
            dot: 'bg-orange-400',
            geomean: stats.rustGeomean,
            speedupPct: stats.rustSpeedupPct,
            wins: stats.winsVsRust,
            parity: stats.parityVsRust,
            losses: stats.lossesVsRust,
        },
    ];

    const facts = [
        {label: 'Implemented', value: String(stats.implemented)},
        {label: 'Not measured', value: String(stats.unsupported)},
        {label: 'Compile time', value: data.toolchain.compileTime.prismio.formatted},
        {label: 'Binary size', value: data.toolchain.binarySize.prismio.formatted},
    ];

    return (
        <section aria-labelledby="bench-heading" className="mx-auto max-w-7xl px-6 py-24 max-md:py-16">
            <div className="grid items-end gap-8 lg:grid-cols-12 max-md:gap-3">
                <div className="lg:col-span-8">
                    <h2 id="bench-heading" className="text-4xl font-semibold tracking-[-0.035em] text-white md:text-5xl">
                        Performance claims with receipts.
                    </h2>
                    <p className="mt-6 max-w-3xl text-base leading-7 text-zinc-300">
                        The maintained suite contains {stats.total} canonical workloads across {data.categories.length} categories.{' '}
                        {stats.implemented} run equivalent Prismio, C++, and Rust implementations with
                        checksum validation and median timing. The other {stats.unsupported} are listed as not
                        measured yet, each with its reason, rather than hidden behind benchmark-only substitutes.
                    </p>
                </div>
                <div className="lg:col-span-4 lg:text-right">
                    <Link
                        href="/benchmarks"
                        className="max-md:min-h-11 max-md:text-base inline-flex items-center gap-2 text-sm font-semibold text-indigo-300 transition-colors hover:text-indigo-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    >
                        Open the complete benchmark report
                        <ArrowRight size={15} />
                    </Link>
                </div>
            </div>

            {/* Headline ratios */}
            <div className="mt-14 max-md:mt-8 grid divide-y divide-white/[0.1] border-y border-white/[0.1] md:grid-cols-2 md:divide-x md:divide-y-0">
                {arms.map((arm) => {
                    const faster = arm.speedupPct >= 0;
                    return (
                        <div key={arm.key} className="py-9 md:px-10 md:first:pl-0 md:last:pr-0 max-md:py-8">
                            <div className={`flex items-center gap-2.5 text-sm font-medium ${arm.tone}`}>
                                <span aria-hidden className={`size-2 rounded-full ${arm.dot}`} />
                                {arm.label}
                                <span className="font-mono text-xs font-normal text-zinc-400">{arm.detail}</span>
                            </div>
                            <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
                                <span className="font-mono text-6xl font-semibold tracking-tight text-white">
                                    {arm.geomean.toFixed(2)}×
                                </span>
                                <span
                                    className={`rounded-md px-2.5 py-1 text-sm font-medium ${
                                        faster ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                                    }`}
                                >
                                    {Math.abs(arm.speedupPct).toFixed(1)}% {faster ? 'faster' : 'slower'}
                                </span>
                            </div>
                            <p className="mt-4 text-sm leading-6 text-zinc-400">
                                Geometric mean of the time ratio across {compared} workloads. Lower is faster.
                            </p>
                            <p className="mt-2 font-mono text-xs text-zinc-300">
                                {arm.wins} faster · {arm.parity} parity · {arm.losses} slower
                            </p>
                        </div>
                    );
                })}
            </div>

            {/* The key supporting facts stay compact on the homepage. */}
            <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 text-sm">
                {facts.map((fact) => (
                    <div key={fact.label} className="flex items-baseline gap-2">
                        <dt className="text-zinc-400">{fact.label}</dt>
                        <dd className="font-mono font-semibold text-white">{fact.value}</dd>
                    </div>
                ))}
            </dl>

            <ul className="mt-8 grid gap-4 text-sm leading-6 text-zinc-400 sm:grid-cols-2 sm:gap-10">
                <li className="flex gap-3">
                    <span aria-hidden className="mt-3 h-px w-3 shrink-0 bg-zinc-500" />
                    <span>
                        Each workload is written to express the same algorithm in all three languages and must produce the
                        same checksum. Known differences are listed in the suite’s README. Fixtures are created outside the
                        timed region.
                    </span>
                </li>
                <li className="flex gap-3">
                    <span aria-hidden className="mt-3 h-px w-3 shrink-0 bg-zinc-500" />
                    <span>
                        Missing standard-library capabilities remain visible in the catalog instead of being replaced with
                        private benchmark implementations.
                    </span>
                </li>
            </ul>

            <p className="mt-6 text-xs leading-5 text-zinc-400">
                Featured medians are from the latest checked-in {runs}-run result set ({data.formattedDate}). Results vary by
                machine and toolchain.
            </p>

            <ArchitectureNote className="mt-8"/>
        </section>
    );
}
