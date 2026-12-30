/** Shown on the home page, emitted as FAQPage JSON-LD, and written to public/ai/faq.json and llms.txt. */
export const faqItems = [
    {
        question: "What is Prismio Packages?",
        answer:
            "Prismio Packages lists the official libraries maintained by the Prismio team, which a project adds by name in its build.ums manifest.",
    },
    {
        question: "Can I use these packages today?",
        answer:
            "Not yet. Adding a dependency by name or from a Git repository is planned for Prismio 0.5.0. Until then, a dependency has to be a local path.",
    },
    {
        question: "How do I share my own library?",
        answer:
            "Put it in a GitHub repository and tag a release. Others will depend on it with git and the tag. Prismio has no open registry and nothing to publish to.",
    },
    {
        question: "Does adding a package run scripts?",
        answer:
            "No. A package declares what it needs in its manifest, so adding it never runs an arbitrary script.",
    },
] as const;
