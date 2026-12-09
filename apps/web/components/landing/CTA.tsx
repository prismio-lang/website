import React from 'react';
import Link from 'next/link';
import {ArrowRight, ArrowUpRight, BookOpen, Terminal} from 'lucide-react';
import GithubIcon from '@/components/icons/GithubIcon';

const NOT_YET = [
    'Networking and regex',
    'Mutexes and work-stealing pools',
    'Reflection and explicit SIMD types',
    'Memory-mapped files and custom allocators',
];

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400';

export default function CTA() {
    return (
        <section aria-labelledby="status-heading" className="mx-auto max-w-7xl px-6 py-24 max-md:py-16">
            {/* Status: short on purpose; the sections above already say what ships. */}
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-16 max-md:gap-8">
                <div className="lg:col-span-5">
                    <h2 id="status-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white md:text-4xl">
                        Pre-1.0, and plain about it.
                    </h2>
                    <p className="mt-5 max-w-md text-base leading-7 text-zinc-300">
                        Syntax, library and ABI can still change between releases. Use Prismio for compiler work and
                        experiments, not yet for production.
                    </p>
                    <Link
                        href="/roadmap"
                        className={`mt-6 max-md:mt-3 max-md:min-h-11 max-md:text-base inline-flex items-center gap-2 text-sm font-semibold text-indigo-300 transition-colors hover:text-indigo-200 ${FOCUS}`}
                    >
                        See the engineering roadmap
                        <ArrowRight size={15} />
                    </Link>
                </div>

                <dl className="divide-y divide-white/[0.1] lg:col-span-7">
                    <div className="grid gap-3 py-5 sm:grid-cols-[7.5rem_1fr] sm:gap-6">
                        <dt className="font-mono text-sm font-semibold text-amber-200">Not yet</dt>
                        <dd>
                            <ul className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
                                {NOT_YET.map((item) => (
                                    <li key={item} className="flex gap-3 text-sm leading-6 text-zinc-300 max-md:text-base">
                                        <span aria-hidden className="mt-3 h-px w-3 shrink-0 bg-amber-200" />
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </dd>
                    </div>
                    <div className="grid gap-1 py-5 sm:grid-cols-[7.5rem_1fr] sm:gap-6">
                        <dt className="font-mono text-sm font-semibold text-indigo-300">Next</dt>
                        <dd className="text-sm leading-6 text-zinc-300 max-md:text-base max-md:leading-7">
                            0.4.0, with no date. Every change lands on GitHub, and{' '}
                            <a
                                href="https://github.com/prismio-lang/prismio/issues"
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex items-center gap-1 font-medium text-indigo-300 transition-colors hover:text-indigo-200 ${FOCUS}`}
                            >
                                the open issues
                                <ArrowUpRight size={14} />
                            </a>{' '}
                            show what is in progress.
                        </dd>
                    </div>
                </dl>
            </div>

            {/* Final call to action */}
            <div className="mt-28 border-t border-white/[0.1] pt-20 text-center max-md:mt-16 max-md:pt-14">
                <h2 className="mx-auto max-w-3xl text-4xl font-semibold tracking-[-0.035em] text-white md:text-5xl">
                    Build a program. <span className="text-sky-300">Inspect what the compiler decided.</span>
                </h2>
                <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-zinc-300">
                    Install Prismio, run an example, and ask AIF where each value lives and why.
                    The compiler, standard library, benchmark suite, and design evidence are open for inspection.
                </p>
                <div className="mt-9 flex flex-wrap items-center justify-center gap-3 max-md:mt-8 max-sm:flex-col max-sm:items-stretch">
                    <Link
                        href="/install"
                        className={`max-md:h-12 max-md:justify-center max-md:text-base inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black transition-colors hover:bg-zinc-200 ${FOCUS}`}
                    >
                        <Terminal size={16} />
                        Install Prismio
                    </Link>
                    <a
                        href="https://docs.prismio.org"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`max-md:h-12 max-md:justify-center max-md:text-base inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 px-5 text-sm font-medium text-zinc-100 transition-colors hover:bg-white/[0.06] ${FOCUS}`}
                    >
                        <BookOpen size={16} />
                        Read the docs
                        <ArrowUpRight size={14} className="opacity-60" />
                    </a>
                    <a
                        href="https://github.com/prismio-lang/prismio"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`max-md:h-12 max-md:justify-center max-md:text-base inline-flex h-11 items-center gap-2 px-3 text-sm font-medium text-zinc-300 transition-colors hover:text-white ${FOCUS}`}
                    >
                        <GithubIcon size={16} />
                        View on GitHub
                    </a>
                </div>
            </div>
        </section>
    );
}
