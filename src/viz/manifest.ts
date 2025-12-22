/**
 * Shared contract for non-Astro static HTML huts (e.g. astrohut's `hut_viz.py`).
 * Each hut publishes a `<mount>/manifest.json` containing an array of ManifestEntry items,
 * where `href` and `thumb` are relative to `<mount>/`.
 */
export interface ManifestEntry {
  name: string;
  href: string;
  title?: string;
  thumb?: string | null;
}

/**
 * Fetch and validate `<mount>/manifest.json` using a site-relative URL resolver
 * (e.g. astroject's `sitePath`).
 */
export async function loadManifest(
  mount: string,
  resolveUrl: (rel: string) => string = (rel) => "/" + rel.replace(/^\/+/, "")
): Promise<ManifestEntry[]> {
  const prefix = mount.replace(/^\/+|\/+$/g, "");
  try {
    const r = await fetch(resolveUrl(`${prefix}/manifest.json`), { cache: "no-cache" });
    if (!r.ok) return [];
    const d: unknown = await r.json();
    return Array.isArray(d)
      ? d.filter((v): v is ManifestEntry => typeof v?.name === "string" && typeof v?.href === "string")
      : [];
  } catch {
    return [];
  }
}

/** Resolve a ManifestEntry's viewer URL (explicit index.html, preserving query strings). */
export function resolveManifestEntryUrl(
  mount: string,
  entry: ManifestEntry,
  resolveUrl: (rel: string) => string = (rel) => "/" + rel.replace(/^\/+/, "")
): string {
  const prefix = mount.replace(/^\/+|\/+$/g, "");
  const [pathPart, query] = entry.href.split(/\?(.*)/s);
  const normalized = /\.html?$/.test(pathPart) ? pathPart : pathPart.replace(/\/?$/, "/index.html");
  return resolveUrl(`${prefix}/${normalized}${query ? "?" + query : ""}`);
}
