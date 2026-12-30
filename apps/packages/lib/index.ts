/** The official package index (apps/packages-api), read in the browser so a new release needs no redeploy. */
export interface OfficialPackage {
    name: string;
    description: string;
    repository_url: string;
    /** Newest first, and empty before the first release. */
    versions: { version: string; min_prismio: string }[];
}

const API = process.env.NEXT_PUBLIC_PACKAGES_API || "https://registry.prismio.org";

export async function fetchOfficialPackages(signal: AbortSignal): Promise<OfficialPackage[]> {
    const response = await fetch(`${API}/v1/packages`, {signal});
    if (!response.ok) throw new Error(`The package index answered ${response.status}.`);
    const body: { packages: OfficialPackage[] } = await response.json();
    return body.packages;
}
