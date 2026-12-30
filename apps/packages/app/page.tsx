import HeaderMain from "@/components/HeaderMain";
import FooterMain from "@/components/FooterMain";
import FAQ from "@/components/landing/FAQ";
import OfficialPackages from "@/components/packages/OfficialPackages";
import Manifest, {type Token} from "@/components/packages/Manifest";
import CopyLine from "@/components/packages/CopyLine";
import {JsonLd} from "@/components/json-ld";
import {homeStructuredData} from "@/config/structured-data";

const CODE = "rounded bg-zinc-950/[0.06] px-1.5 py-0.5 font-mono text-[0.85em] text-zinc-900";
const GIT_LINE = `charts = git("https://github.com/you/charts", ref = "v1.0.0")`;

/** The two ways in, as they are written. The names are placeholders, not published packages. */
const DEPENDENCIES: Token[][] = [
    [["dependencies", "word"], [" {"]],
    [["    // Official: by name", "note"]],
    [["    json = "], ['"1.0.0"', "string"]],
    [[""]],
    [["    // Community: from GitHub", "note"]],
    [["    charts = "], ["git", "word"], ["("]],
    [["        "], ['"https://github.com/you/charts"', "string"], [","]],
    [["        ref = "], ['"v1.0.0"', "string"]],
    [["    )"]],
    [["}"]],
];

const LIBRARY: Token[][] = [
    [["project", "word"], [" {"]],
    [["    name = "], ['"charts"', "string"]],
    [["    version = "], ['"1.0.0"', "string"]],
    [["    prismio = "], ['"0.5.0"', "string"]],
    [["}"]],
    [[""]],
    [["targets", "word"], [" {"]],
    [["    "], ["library", "word"], ["("], ['"charts"', "string"], [") {"]],
    [["        entry = "], ['"src/lib.psm"', "string"]],
    [["    }"]],
    [["}"]],
];

const STEPS = [
    {title: "Declare a library", body: "Give your build.ums a library target, named after the project."},
    {title: "Tag a release", body: "Push the repository to GitHub and tag the commit, for example v1.0.0."},
    {title: "Share the line", body: "Others add it to their dependencies. There is nothing to register or publish."},
];

export default function PackagesHomePage() {
    return (
        <div className="relative min-h-screen">
            <JsonLd data={homeStructuredData}/>
            <HeaderMain/>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-gradient-to-b from-prismio/[0.12] to-transparent"/>
            <main className="relative z-10 mx-auto w-full max-w-6xl px-6">
                <section className="grid items-center gap-12 pb-20 pt-14 md:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-16 lg:pb-28">
                    <div className="min-w-0">
                        <h1 className="text-balance text-[clamp(2.5rem,6vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-zinc-950">
                            One line adds a library.
                        </h1>
                        <p className="mt-6 max-w-xl text-lg leading-8 text-zinc-600">
                            Official packages go into <code className={CODE}>build.ums</code> by name. Community
                            libraries come straight from their GitHub repository.
                        </p>
                        <div className="mt-8 flex flex-wrap gap-3">
                            <a href="#official" className="inline-flex h-11 items-center rounded-xl bg-zinc-950 px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prismio-ink focus-visible:ring-offset-2">
                                Browse official packages
                            </a>
                            <a href="#community" className="inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold text-zinc-950 ring-1 ring-zinc-300 transition-[background-color,transform] duration-150 hover:bg-zinc-950/[0.04] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prismio-ink">
                                Share your library
                            </a>
                        </div>
                        <p className="mt-8 max-w-xl text-sm leading-6 text-zinc-600">
                            Adding packages by name or from Git is planned for Prismio 0.5.0. Until then, a dependency
                            has to be a local path.
                        </p>
                    </div>
                    <Manifest title="Planned syntax" lines={DEPENDENCIES}/>
                </section>

                <OfficialPackages/>

                <section id="community" aria-labelledby="community-heading" className="scroll-mt-24 border-t border-zinc-200 py-20 md:py-28">
                    <h2 id="community-heading" className="text-balance text-3xl font-semibold tracking-[-0.03em] text-zinc-950 sm:text-4xl">
                        Share from your own repository
                    </h2>
                    <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
                        Community packages live on GitHub, under your name and your rules. Depending on them is planned
                        for Prismio 0.5.0.
                    </p>
                    <div className="mt-12 grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-16">
                        <ol className="min-w-0">
                            {STEPS.map((step, i) => (
                                <li key={step.title} className="relative flex gap-5 pb-9 last:pb-0">
                                    {i < STEPS.length - 1 && <span aria-hidden="true" className="absolute bottom-1 left-4 top-10 w-px bg-zinc-200"/>}
                                    <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-prismio/20 text-sm font-semibold text-prismio-ink">{i + 1}</span>
                                    <div className="min-w-0 pt-1">
                                        <h3 className="font-semibold text-zinc-950">{step.title}</h3>
                                        <p className="mt-1.5 max-w-md text-sm leading-6 text-zinc-600">{step.body}</p>
                                        {i === STEPS.length - 1 && <div className="mt-4"><CopyLine line={GIT_LINE}/></div>}
                                    </div>
                                </li>
                            ))}
                        </ol>
                        <Manifest title="Your library, planned" lines={LIBRARY}/>
                    </div>
                </section>

                <FAQ/>
            </main>
            <FooterMain/>
        </div>
    );
}
