"use client";

import React, {useEffect, useState} from "react";
import {ArrowUpRight} from "lucide-react";
import CopyLine from "@/components/packages/CopyLine";
import {fetchOfficialPackages, type OfficialPackage} from "@/lib";

type State = { status: "loading" } | { status: "failed" } | { status: "ready"; packages: OfficialPackage[] };

export default function OfficialPackages() {
    const [state, setState] = useState<State>({status: "loading"});
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        fetchOfficialPackages(controller.signal)
            .then((packages) => setState({status: "ready", packages}))
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;
                console.error(error);
                setState({status: "failed"});
            });
        return () => controller.abort();
    }, [attempt]);

    return (
        <section id="official" aria-labelledby="official-heading" className="scroll-mt-24 pb-20 md:pb-28">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                <h2 id="official-heading" className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 sm:text-4xl">
                    Official packages
                </h2>
                <p className="text-sm text-zinc-600">Maintained by the Prismio team.</p>
            </div>

            <div aria-live="polite" aria-busy={state.status === "loading"} className="mt-8 overflow-hidden rounded-2xl bg-white ring-1 ring-zinc-200">
                {state.status === "loading" && (
                    <div className="px-6 py-7">
                        <span className="sr-only">Loading packages</span>
                        <div className="h-4 w-32 rounded bg-zinc-100 motion-safe:animate-pulse"/>
                        <div className="mt-3 h-3 w-2/3 rounded bg-zinc-100 motion-safe:animate-pulse"/>
                    </div>
                )}

                {state.status === "failed" && (
                    <Notice title="The package list could not be loaded" body="Check your connection, then try again.">
                        <button
                            type="button"
                            onClick={() => {
                                setState({status: "loading"});
                                setAttempt((n) => n + 1);
                            }}
                            className={ACTION}
                        >
                            Try again
                        </button>
                    </Notice>
                )}

                {state.status === "ready" && state.packages.length === 0 && (
                    <Notice title="No official package has been released yet" body="The first releases will be listed here, each with the line to copy.">
                        <a href="https://github.com/prismio-lang" target="_blank" rel="noopener noreferrer" className={ACTION}>
                            Follow on GitHub <ArrowUpRight size={14}/>
                        </a>
                    </Notice>
                )}

                {state.status === "ready" && state.packages.length > 0 && (
                    <ul className="divide-y divide-zinc-200">
                        {state.packages.map((pkg) => <PackageRow key={pkg.name} pkg={pkg}/>)}
                    </ul>
                )}
            </div>
        </section>
    );
}

const ACTION =
    "inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-5 text-sm font-semibold text-zinc-950 ring-1 ring-zinc-300 transition-[background-color,transform] duration-150 hover:bg-zinc-950/[0.04] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prismio-ink";

function Notice({title, body, children}: { title: string; body: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-5 px-6 py-7">
            <div>
                <h3 className="font-semibold text-zinc-950">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-zinc-600">{body}</p>
            </div>
            {children}
        </div>
    );
}

function PackageRow({pkg}: { pkg: OfficialPackage }) {
    const latest = pkg.versions[0];
    return (
        <li className="grid items-center gap-x-8 gap-y-3 px-6 py-6 transition-colors hover:bg-zinc-50/60 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
            <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h3 className="font-mono text-[15px] font-semibold text-zinc-950">{pkg.name}</h3>
                    {latest && <span className="font-mono text-xs text-zinc-500">{latest.version} · Prismio {latest.min_prismio}+</span>}
                    <a
                        href={pkg.repository_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${pkg.name} source code`}
                        className="inline-flex items-center gap-0.5 rounded text-xs font-medium text-prismio-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prismio-ink"
                    >
                        Source <ArrowUpRight size={11}/>
                    </a>
                </div>
                <p className="mt-1.5 max-w-2xl text-sm leading-6 text-zinc-600">{pkg.description}</p>
            </div>
            {latest ? <CopyLine line={`${pkg.name} = "${latest.version}"`}/> : <p className="text-sm text-zinc-500">Not released yet</p>}
        </li>
    );
}
