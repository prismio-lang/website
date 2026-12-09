import React from 'react';
import { Timer, HardDrive, MemoryStick } from 'lucide-react';
import { ToolchainData, MemoryComparison } from '@/lib/benchmarks';

/** "1.02×", or a dash when the run recorded no memory figure. */
function multiple(ratio: number | undefined): string {
    return ratio && isFinite(ratio) ? `${ratio.toFixed(2)}×` : '—';
}

function MemoryRow({ label, color, comparison }: { label: string; color: string; comparison: MemoryComparison }) {
    return (
        <div className="space-y-1">
            <div className="flex items-baseline justify-between">
                <span className={`text-xs font-mono ${color}`}>vs {label}</span>
                <span className="font-mono text-2xl font-bold text-white">{multiple(comparison.geomean)}</span>
            </div>
            {comparison.lowest && comparison.highest && (
                <p className="text-xs leading-5 text-zinc-400 font-mono">
                    {multiple(comparison.lowest.ratio)} ({comparison.lowest.name}) to {multiple(comparison.highest.ratio)} ({comparison.highest.name})
                </p>
            )}
        </div>
    );
}

interface ToolchainMetricsProps {
    toolchain: ToolchainData;
    totalWorkloads: number;
    /** Arms whose compile time is from an earlier build, not this run (results.json `cached_builds`). */
    cachedBuilds?: string[];
    /** Profile the Prismio compiler itself was built in, when the run recorded it. */
    prismioProfile?: string;
}

export default function ToolchainMetrics({ toolchain, totalWorkloads, cachedBuilds = [], prismioProfile }: ToolchainMetricsProps) {
    const armNames: Record<string, string> = { cpp: 'C++', rust: 'Rust', prismio: 'Prismio' };
    const cachedNames = cachedBuilds.map((arm) => armNames[arm] ?? arm);
    const { compileTime, binarySize, peakMemory } = toolchain;

    // Relative scales for progress bars
    const maxCompile = Math.max(
        compileTime.prismio.raw,
        compileTime.cpp.raw,
        compileTime.rust.raw,
        1
    );

    const maxBinary = Math.max(
        binarySize.prismio.raw,
        binarySize.cpp.raw,
        binarySize.rust.raw,
        1
    );

    const prismioCompilePct = Math.round((compileTime.prismio.raw / maxCompile) * 100);
    const cppCompilePct = Math.round((compileTime.cpp.raw / maxCompile) * 100);
    const rustCompilePct = Math.round((compileTime.rust.raw / maxCompile) * 100);

    const prismioBinaryPct = Math.round((binarySize.prismio.raw / maxBinary) * 100);
    const cppBinaryPct = Math.round((binarySize.cpp.raw / maxBinary) * 100);
    const rustBinaryPct = Math.round((binarySize.rust.raw / maxBinary) * 100);

    return (
        <section aria-label="Toolchain Compilation Speed, Binary Footprint and Peak Memory" className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-xl font-semibold tracking-[-0.02em] text-white">
                        Toolchain, Binary Footprint &amp; Memory
                    </h2>
                    <p className="text-xs text-zinc-400 max-md:mt-1 max-md:text-sm">
                        Wall-clock compilation speed, final stripped binary size and peak memory across the full {totalWorkloads}-workload suite.
                    </p>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {/* Card 1: Compilation Speed */}
                <div className="rounded-2xl border border-white/10 bg-[#0b0c10] p-6 space-y-5 max-md:p-5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                        <div className="flex items-center gap-2">
                            <Timer size={15} className="text-zinc-300" />
                            <span className="font-medium text-zinc-300">Compilation Speed</span>
                        </div>
                        <span className="font-mono text-zinc-400">Suite Clean Build</span>
                    </div>

                    <div className="flex items-baseline gap-3">
                        <span className="font-mono text-3xl font-bold text-white">
                            {compileTime.prismio.formatted}
                        </span>
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-400 font-sans">
                            {compileTime.vsCppSpeedupPct >= 0
                                ? `${compileTime.vsCppSpeedupPct.toFixed(1)}% faster than Clang++`
                                : `${Math.abs(compileTime.vsCppSpeedupPct).toFixed(1)}% vs Clang++`}
                        </span>
                    </div>

                    <p className="text-xs leading-5 text-zinc-400 max-md:text-sm max-md:leading-6">
                        Time required to compile all 88 workloads across the complete benchmark suite
                    </p>

                    {/* Comparative Bars */}
                    <div className="space-y-3 pt-2">
                        {/* Prismio */}
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs font-mono">
                                <span className="text-purple-300 font-medium">Prismio</span>
                                <span className="text-white font-semibold">{compileTime.prismio.formatted}</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                    style={{ width: `${prismioCompilePct}%` }}
                                    className="h-full bg-purple-400 rounded-full transition-all duration-500"
                                />
                            </div>
                        </div>

                        {/* C++20 */}
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs font-mono">
                                <span className="text-sky-300">C++20 (Clang -O3)</span>
                                <span className="text-zinc-300">{compileTime.cpp.formatted}</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                    style={{ width: `${cppCompilePct}%` }}
                                    className="h-full bg-sky-400/80 rounded-full transition-all duration-500"
                                />
                            </div>
                        </div>

                        {/* Rust */}
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs font-mono">
                                <span className="text-orange-300">Rust (rustc opt-3)</span>
                                <span className="text-zinc-300">{compileTime.rust.formatted}</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                    style={{ width: `${rustCompilePct}%` }}
                                    className="h-full bg-orange-400/80 rounded-full transition-all duration-500"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Card 2: Binary Size */}
                <div className="rounded-2xl border border-white/10 bg-[#0b0c10] p-6 space-y-5 max-md:p-5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                        <div className="flex items-center gap-2">
                            <HardDrive size={15} className="text-zinc-300" />
                            <span className="font-medium text-zinc-300">Binary Footprint</span>
                        </div>
                        <span className="font-mono text-zinc-400">Stripped Executable</span>
                    </div>

                    <div className="flex items-baseline gap-3">
                        <span className="font-mono text-3xl font-bold text-white">
                            {binarySize.prismio.formatted}
                        </span>
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-400 font-sans">
                            {binarySize.vsRustReductionPct >= 0
                                ? `${binarySize.vsRustReductionPct.toFixed(1)}% smaller than Rust`
                                : `${Math.abs(binarySize.vsRustReductionPct).toFixed(1)}% vs Rust`}
                        </span>
                    </div>

                    <p className="text-xs leading-5 text-zinc-400 max-md:text-sm max-md:leading-6">
                        Final executable size measured across all three compilers after stripping debug symbols.
                    </p>

                    {/* Comparative Bars */}
                    <div className="space-y-3 pt-2">
                        {/* C++20 */}
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs font-mono">
                                <span className="text-sky-300">C++20 (Clang -O3)</span>
                                <span className="text-zinc-300">{binarySize.cpp.formatted}</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                    style={{ width: `${cppBinaryPct}%` }}
                                    className="h-full bg-sky-400/80 rounded-full transition-all duration-500"
                                />
                            </div>
                        </div>

                        {/* Prismio */}
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs font-mono">
                                <span className="text-purple-300 font-medium">Prismio</span>
                                <span className="text-white font-semibold">{binarySize.prismio.formatted}</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                    style={{ width: `${prismioBinaryPct}%` }}
                                    className="h-full bg-purple-400 rounded-full transition-all duration-500"
                                />
                            </div>
                        </div>

                        {/* Rust */}
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs font-mono">
                                <span className="text-orange-300">Rust (rustc opt-3)</span>
                                <span className="text-zinc-300">{binarySize.rust.formatted}</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                    style={{ width: `${rustBinaryPct}%` }}
                                    className="h-full bg-orange-400/80 rounded-full transition-all duration-500"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Card 3: Peak Memory */}
                <div className="rounded-2xl border border-white/10 bg-[#0b0c10] p-6 space-y-5 max-md:p-5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                        <div className="flex items-center gap-2">
                            <MemoryStick size={15} className="text-zinc-300" />
                            <span className="font-medium text-zinc-300">Peak Memory</span>
                        </div>
                        <span className="font-mono text-zinc-400">Geometric Mean</span>
                    </div>

                    <div className="space-y-4">
                        <MemoryRow label="C++" color="text-sky-300" comparison={peakMemory.vsCpp} />
                        <MemoryRow label="Rust" color="text-orange-300" comparison={peakMemory.vsRust} />
                    </div>

                    <p className="text-xs leading-5 text-zinc-400 max-md:text-sm max-md:leading-6">
                        Prismio&apos;s peak resident memory as a multiple of the other compiler&apos;s, across {peakMemory.workloads} workloads.
                        Below 1× is less memory. The range is the lowest and highest single workload.
                    </p>
                </div>
            </div>
        </section>
    );
}
