import {faqItems} from "@/config/faq";
import {siteConfig} from "@/config/site";
import {PRISMIO_RELEASE_DATE, PRISMIO_VERSION} from "@prismio/utils";

/** schema.org versions are bare numbers; the shared constant is the tag name ("v0.3.0"). */
const VERSION = PRISMIO_VERSION.replace(/^v/, "");

export const PRISMIO_ORG_ID =
  "https://prismio.org/#organization";

export const PRISMIO_WEBSITE_ID =
  "https://prismio.org/#website";

export const PRISMIO_SOFTWARE_ID =
  "https://prismio.org/#software";

export const SAKSHAM_PERSON_ID =
  "https://prismio.org/team/saksham-jaiswal/#person";

/** The publisher and the site: on every page. */
export const prismioStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": PRISMIO_ORG_ID,
      "name": "Prismio",
      "url": "https://prismio.org",
      "description":
        "Prismio is an open-source systems programming language that compiles to native machine code through LLVM.",
      "founder": {
        "@id": SAKSHAM_PERSON_ID
      },
      "logo": "https://prismio.org/icons/prismio.png",
      "sameAs": [
        siteConfig.wikidata,
        siteConfig.rosettaCode,
        siteConfig.github,
        siteConfig.githubOrg,
        siteConfig.homebrewTap,
        siteConfig.jetbrainsPlugin,
        siteConfig.vscodeExtension,
        siteConfig.fossUnitedGrant,
        siteConfig.discord
      ]
    },
    {
      "@type": "WebSite",
      "@id": PRISMIO_WEBSITE_ID,
      "name": "Prismio",
      "url": "https://prismio.org",
      "description": siteConfig.description,
      "inLanguage": "en",
      "publisher": {
        "@id": PRISMIO_ORG_ID
      }
    }
  ]
};

/** The creator, on the home page and on his own page. */
const sakshamPerson = {
  "@type": "Person",
  "@id": SAKSHAM_PERSON_ID,
  "name": "Saksham Jaiswal",
  "url":
    "https://prismio.org/team/saksham-jaiswal",
  "jobTitle": "Creator & Lead Developer",
  "worksFor": {
    "@id": PRISMIO_ORG_ID
  },
  "sameAs": [
    "https://github.com/saksham1319",
    "https://www.linkedin.com/in/saksham6975/"
  ]
};

/** The product, its source and its creator: on the home page, where they are described. */
export const prismioEntityData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": PRISMIO_SOFTWARE_ID,
      "name": "Prismio",
      "applicationCategory": "DeveloperApplication",
      "applicationSubCategory": "Compiler and Systems Programming Language",
      "operatingSystem": "macOS (Apple silicon), Linux (x64, ARM64), Windows (x64, ARM64)",
      "description": siteConfig.description,
      "url": "https://prismio.org",
      "downloadUrl": "https://prismio.org/install",
      "license": "https://www.apache.org/licenses/LICENSE-2.0",
      "softwareVersion": VERSION,
      "datePublished": PRISMIO_RELEASE_DATE,
      "dateModified": PRISMIO_RELEASE_DATE,
      "releaseNotes": `https://prismio.org/releases/${VERSION}`,
      "installUrl": "https://prismio.org/install",
      "isAccessibleForFree": true,
      "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
      // The toolchain carries its own LLVM; what the machine needs is the system linker and C library.
      "softwareRequirements": "The platform's C linker and C library (Xcode Command Line Tools, a C development package, or the Visual Studio C++ workload)",
      "author": {
        "@id": SAKSHAM_PERSON_ID
      },
      "publisher": {
        "@id": PRISMIO_ORG_ID
      },
      "sameAs": [
        siteConfig.wikidata,
        siteConfig.rosettaCode,
        siteConfig.github,
        siteConfig.homebrewTap,
        siteConfig.jetbrainsPlugin,
        siteConfig.vscodeExtension,
        siteConfig.fossUnitedGrant
      ]
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": `${siteConfig.github}#source`,
      "name": "Prismio source code",
      "codeRepository": siteConfig.github,
      "programmingLanguage": "Prismio",
      "version": VERSION,
      "isPartOf": {
        "@id": PRISMIO_ORG_ID
      },
      "targetProduct": {
        "@id": PRISMIO_SOFTWARE_ID
      },
      "license": "https://www.apache.org/licenses/LICENSE-2.0"
    },
    sakshamPerson
  ]
};

export const faqStructuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": faqItems.map(({question, answer}) => ({
    "@type": "Question",
    "name": question,
    "acceptedAnswer": {
      "@type": "Answer",
      "text": answer
    }
  }))
};

/** The creator's own page. */
export const sakshamProfileData = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  "url": "https://prismio.org/team/saksham-jaiswal",
  "mainEntity": sakshamPerson
};
