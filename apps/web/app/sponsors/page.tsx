import React from "react";
import {ArrowUpRight, Mail} from "lucide-react";
import GithubIcon from "@/components/icons/GithubIcon";
import HeaderMain from "@/components/HeaderMain";
import FooterMain from "@prismio/ui/FooterMain";
import {siteConfig} from "@/config/site";
import {pageMetadata} from "@/lib/seo";

export const metadata = pageMetadata({
    title: "Sponsor Prismio — GitHub Sponsors and Bank Transfer",
    description: "Support Prismio on GitHub Sponsors or by bank transfer. What the funding pays for, how to sponsor, and how sponsors are credited.",
    path: "/sponsors",
});

const CARD = "rounded-3xl border border-white/[0.08] bg-[#0c0c0e]/70 backdrop-blur-xl";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400";

const GITHUB_SPONSORS = siteConfig.githubSponsors;

const sponsorMail = (subject: string) => `mailto:${siteConfig.email}?subject=${encodeURIComponent(subject)}`;

const FUNDING = [
    {
        title: "Focused development time",
        detail: "Hours spent on the hard parts: the memory model (AIF), the LLVM backend, and concurrency.",
    },
    {
        title: "Engineering capacity beyond one maintainer",
        detail: "Prismio is developed by one person today. Sustained funding is what would let an infrastructure engineer join the project.",
    },
    {
        title: "CI and benchmark hardware",
        detail: "A dedicated machine for reproducible benchmark timing, and runners for the five-platform bootstrap and the full benchmark runs.",
    },
    {
        title: "Hosting",
        detail: "Hosting for prebuilt toolchain archives, the documentation, and the website.",
    },
];

const STEPS = [
    {
        title: "Send an email",
        detail: "Say who you are and roughly what you would like to give. Individuals, teams, and organizations are all welcome.",
    },
    {
        title: "Get the bank details",
        detail: "You will receive a reply with the account details. They are not published on this page.",
    },
    {
        title: "Make the transfer",
        detail: "Say how you would like to be credited, or that you would rather stay anonymous.",
    },
];

const PRINCIPLES = [
    {
        title: "100% open source",
        copy: "The compiler, standard library, verifier shims, and documentation are published under Apache-2.0. There will never be an enterprise tier, proprietary compiler flag, or closed source standard library module.",
    },
    {
        title: "Decisions on technical merit",
        copy: "Financial contributions do not buy unilateral feature approval. Syntax changes, semantic decisions, and memory models are decided on technical merit, in the open on GitHub.",
    },
    {
        title: "Money goes to the project",
        copy: "Funds are spent on infrastructure, hosting, and development time for Prismio.",
    },
];

export default function SponsorsPage() {
    return (
        <div className="relative min-h-screen overflow-x-hidden bg-[#070709] text-white selection:bg-indigo-500/30 selection:text-white">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[52rem] bg-[radial-gradient(ellipse_at_68%_8%,rgba(67,56,202,0.18),transparent_54%)]" />

            <HeaderMain />

            <main className="relative z-10 mx-auto max-w-7xl px-6 pt-20 pb-0 md:pt-28 md:pb-0 max-md:px-5 max-md:pt-12">
                {/* Hero */}
                <section className="grid items-start gap-12 border-b border-white/[0.08] pb-20 lg:grid-cols-12 lg:gap-16 max-md:gap-10 max-md:pb-16">
                    <div className="lg:col-span-8">
                        <h1 className="max-w-4xl text-4xl font-semibold leading-[1.05] tracking-[-0.04em] text-white sm:text-5xl md:text-6xl">
                            Support <span className="text-sky-300">Prismio.</span>
                        </h1>
                        <p className="mt-8 max-w-2xl text-base leading-8 text-zinc-300 sm:text-lg">
                            Prismio is built in the open, without venture backing or proprietary licenses.
                            Development is sustained through community contributions and sponsorship.
                        </p>

                        <div className="mt-8 flex flex-wrap items-center gap-3">
                            <a
                                href={GITHUB_SPONSORS}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black transition-colors hover:bg-zinc-200 max-sm:h-12 max-sm:w-full max-sm:justify-center ${FOCUS}`}
                            >
                                <GithubIcon size={16} className="invert" />
                                Sponsor on GitHub
                                <ArrowUpRight size={14} className="opacity-60" />
                            </a>
                            <a
                                href={sponsorMail("Prismio sponsorship")}
                                className={`inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 px-5 text-sm font-medium text-zinc-100 transition-colors hover:bg-white/[0.06] max-sm:h-12 max-sm:w-full max-sm:justify-center ${FOCUS}`}
                            >
                                <Mail size={16} />
                                Pay by bank transfer
                            </a>
                        </div>
                    </div>

                    <aside className={`${CARD} p-6 lg:col-span-4`}>
                        <h2 className="text-sm font-semibold text-white">Our commitment</h2>
                        <p className="mt-3 text-sm leading-7 text-zinc-400 max-md:text-base">
                            Prismio stays free and Apache-2.0 licensed. Sponsorship pays for infrastructure and focused
                            development time.
                        </p>
                    </aside>
                </section>

                {/* Ways to give */}
                <section className="border-b border-white/[0.08] py-24 max-md:py-16" aria-labelledby="ways-heading">
                    <h2 id="ways-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                        Two ways to give.
                    </h2>

                    <div className="mt-12 grid gap-6 md:grid-cols-2 max-md:mt-8 max-md:gap-4">
                        <div className={`${CARD} flex flex-col justify-between border-indigo-500/30 p-8 max-md:p-6`}>
                            <div className="space-y-4">
                                <div className="flex items-center gap-4">
                                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                                        <GithubIcon size={22} />
                                    </span>
                                    <h3 className="text-xl font-semibold text-white">GitHub Sponsors</h3>
                                </div>
                                <p className="text-sm leading-7 text-zinc-400 max-md:text-base">
                                    Give monthly or once, from $5 a month. The goal is $3,000 a month, enough for
                                    full-time compiler development. Progress and the current tiers are on the
                                    sponsors page.
                                </p>
                            </div>
                            <a
                                href={GITHUB_SPONSORS}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400 transition-colors hover:text-indigo-300 max-md:mt-5 max-md:min-h-11 max-md:text-base ${FOCUS}`}
                            >
                                Open GitHub Sponsors
                                <ArrowUpRight size={14} />
                            </a>
                        </div>

                        <div className={`${CARD} flex flex-col justify-between p-8 max-md:p-6`}>
                            <div className="space-y-4">
                                <div className="flex items-center gap-4">
                                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                                        <Mail size={20} className="text-zinc-200" />
                                    </span>
                                    <h3 className="text-xl font-semibold text-white">Bank transfer</h3>
                                </div>
                                <p className="text-sm leading-7 text-zinc-400 max-md:text-base">
                                    For individuals, teams, and organizations that cannot use GitHub. Email first and
                                    you will receive the account details, which are not published here.
                                </p>
                            </div>
                            <a
                                href={sponsorMail("Prismio sponsorship")}
                                className={`mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400 transition-colors hover:text-indigo-300 max-md:mt-5 max-md:min-h-11 max-md:text-base ${FOCUS}`}
                            >
                                Email to arrange a transfer
                                <ArrowUpRight size={14} />
                            </a>
                        </div>
                    </div>
                </section>

                {/* Where funding would go */}
                <section className="border-b border-white/[0.08] py-24 max-md:py-16" aria-labelledby="funding-heading">
                    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16 max-md:gap-8">
                        <div className="lg:col-span-4">
                            <h2 id="funding-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                                Where funding goes.
                            </h2>
                            <p className="mt-4 text-sm leading-7 text-zinc-400 max-md:text-base">
                                What sponsorship pays for. The goal is $3,000 a month.
                            </p>
                        </div>

                        <div className="divide-y divide-white/[0.1] lg:col-span-8">
                            {FUNDING.map((item) => (
                                <article key={item.title} className="py-8 first:pt-0 last:pb-0">
                                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-white">{item.title}</h3>
                                    <p className="mt-3 max-w-2xl text-base leading-7 text-zinc-300">{item.detail}</p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {/* How to sponsor */}
                <section className="border-b border-white/[0.08] pt-24 max-md:pt-16" aria-labelledby="how-heading">
                    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16 max-md:gap-8">
                        <div className="lg:col-span-4">
                            <h2 id="how-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                                Sponsoring by bank transfer.
                            </h2>
                            <p className="mt-4 text-sm leading-7 text-zinc-400 max-md:text-base">
                                Prefer GitHub? It takes one click, with no steps. These are the steps for a direct transfer.
                            </p>
                        </div>

                        <ol className="space-y-9 lg:col-span-8">
                            {STEPS.map((step, i) => (
                                <li key={step.title} className="relative pl-14 max-md:pl-12">
                                    <span
                                        aria-hidden
                                        className="absolute left-0 top-0 flex size-9 items-center justify-center rounded-full border border-indigo-400/40 bg-indigo-500/10 font-mono text-sm font-semibold text-indigo-100"
                                    >
                                        {i + 1}
                                    </span>
                                    {i < STEPS.length - 1 && (
                                        <span aria-hidden className="absolute bottom-[-2.25rem] left-[17px] top-11 w-px bg-white/[0.1]" />
                                    )}
                                    <h3 className="text-lg font-semibold text-white">{step.title}</h3>
                                    <p className="mt-1 max-w-2xl text-sm leading-7 text-zinc-400 max-md:text-base">{step.detail}</p>
                                </li>
                            ))}
                        </ol>
                    </div>

                    <p className="mt-14 max-w-3xl border-t border-white/[0.1] py-8 text-sm leading-7 text-zinc-300 max-md:mt-10 max-md:text-base">
                        Sponsors who want it are credited by name or logo on this page and in the release notes.
                        Staying anonymous is fine. Questions first?{" "}
                        <a href={sponsorMail("Prismio sponsorship question")} className={`font-medium text-indigo-400 transition-colors hover:text-indigo-300 ${FOCUS}`}>
                            Send an email.
                        </a>
                    </p>
                </section>

                {/* Principles */}
                <section className="border-b border-white/[0.08] py-24 max-md:py-16" aria-labelledby="principles-heading">
                    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16 max-md:gap-8">
                        <div className="lg:col-span-4">
                            <h2 id="principles-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                                What sponsorship does not change.
                            </h2>
                        </div>

                        <div className="divide-y divide-white/[0.1] lg:col-span-8">
                            {PRINCIPLES.map((item) => (
                                <article key={item.title} className="py-8 first:pt-0 last:pb-0">
                                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-white">{item.title}</h3>
                                    <p className="mt-3 max-w-2xl text-base leading-7 text-zinc-300">{item.copy}</p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Supporters */}
                <section className="pt-24 max-md:pt-16" aria-labelledby="supporters-heading">
                    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16 max-md:gap-8">
                        <div className="lg:col-span-4">
                            <h2 id="supporters-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                                Supporters.
                            </h2>
                            <p className="mt-4 text-sm leading-7 text-zinc-400 max-md:text-base">
                                Individuals and teams who contribute to Prismio development and infrastructure.
                            </p>
                        </div>

                        <div className="lg:col-span-8">
                            <div className={`${CARD} p-8 md:p-10 max-md:p-6`}>
                                <h3 className="text-lg font-semibold text-white">No sponsors yet</h3>
                                <p className="mt-2 text-sm leading-7 text-zinc-400 max-md:text-base">
                                    Prismio is funded directly by community contributions with no corporate or venture backing.
                                    Sponsors are credited here, in the repository, and in compiler release notes. Staying anonymous is always an option.
                                </p>
                                <div className="mt-6">
                                    <a
                                        href={GITHUB_SPONSORS}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black transition-colors hover:bg-zinc-200 max-sm:h-12 max-sm:w-full max-sm:justify-center ${FOCUS}`}
                                    >
                                        <GithubIcon size={15} className="invert" />
                                        Sponsor on GitHub
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            <FooterMain />
        </div>
    );
}
