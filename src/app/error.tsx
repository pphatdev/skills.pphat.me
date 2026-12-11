"use client"; // error boundaries are Client Components

import { RuntimeError } from "@/components/RuntimeError";

/** A page threw while rendering: the header and footer (root layout) stay. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
    return <RuntimeError error={error} retry={retry} />;
}
