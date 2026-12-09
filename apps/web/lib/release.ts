import {PRISMIO_RELEASE_DATE} from "@prismio/utils";

const parts = (month: "long" | "short") =>
    new Date(`${PRISMIO_RELEASE_DATE}T00:00:00Z`).toLocaleDateString("en-GB", {
        day: "numeric",
        month,
        year: "numeric",
        timeZone: "UTC",
    });

/** "10 December 2026": the date PRISMIO_VERSION shipped, from the one constant in @prismio/utils. */
export const RELEASE_DATE_LONG = parts("long");

/** "10 Dec 2026". */
export const RELEASE_DATE_SHORT = parts("short");
