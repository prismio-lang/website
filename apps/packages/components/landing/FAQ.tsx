"use client";

import React from "react";
import {Accordion} from "@heroui/react";
import {ChevronDown} from "lucide-react";
import {faqItems} from "@/config/faq";

// File names and manifest words read as code. Answers stay plain text in config/faq.ts, so the FAQPage
// JSON-LD and llms.txt carry no markup.
const CODE = /(build\.ums)/g;

function Answer({text}: { text: string }) {
    return (
        <>
            {text.split(CODE).map((part, i) =>
                i % 2 === 1
                    ? <code key={i} className="rounded bg-zinc-950/[0.06] px-1.5 py-0.5 font-mono text-[0.85em] text-zinc-900">{part}</code>
                    : part,
            )}
        </>
    );
}

/** The same layout as prismio.org's FAQ, on a light page. */
export default function FAQ() {
    return (
        <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-24 border-t border-zinc-200 pt-20 md:pt-28">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-20 max-md:gap-6">
                <div className="lg:col-span-4">
                    <h2 id="faq-heading" className="text-4xl font-semibold tracking-[-0.035em] text-zinc-950 text-balance">
                        Frequently asked questions
                    </h2>
                    <p className="mt-6 text-base leading-7 text-zinc-600">
                        Short answers about packages in Prismio. The documentation has the full detail.
                    </p>
                </div>

                <Accordion hideSeparator className="w-full bg-transparent p-0 lg:col-span-8">
                    {faqItems.map(({question, answer}, index) => (
                        <Accordion.Item key={question} id={`faq-${index}`} className="border-b! border-solid! border-zinc-200! bg-transparent px-0 last:border-b-0!">
                            <Accordion.Heading>
                                <Accordion.Trigger className="flex w-full items-center justify-between gap-6 px-5 py-6 text-left text-lg font-semibold text-zinc-950 transition-colors hover:text-prismio-ink focus-visible:ring-2 focus-visible:ring-prismio-ink max-md:gap-4 max-md:px-0 max-md:py-5">
                                    {question}
                                    <Accordion.Indicator className="shrink-0 text-zinc-500">
                                        <ChevronDown size={20}/>
                                    </Accordion.Indicator>
                                </Accordion.Trigger>
                            </Accordion.Heading>
                            <Accordion.Panel>
                                <Accordion.Body className="max-w-3xl px-5 pb-7 pt-0 text-base leading-7 text-zinc-600 max-md:px-0 max-md:pb-6">
                                    <Answer text={answer}/>
                                </Accordion.Body>
                            </Accordion.Panel>
                        </Accordion.Item>
                    ))}
                </Accordion>
            </div>
        </section>
    );
}
