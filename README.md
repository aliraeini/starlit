# starlit-core

Shared Astro + Starlight integration package used by `astroject` and minimal docs/slides sites.

## What it provides

* **`starlit-core`** (`starlitCore(opts)`): external `../content` sync into `.synced/`, `staticMounts` (dev middleware + optional build copy for sibling `../public` and non-Astro static HTML huts such as `astrohut`), optional `subpathSafe` (`astro-relative-links` + `404.html` fix + relative Vite JS asset URLs), and optional `math` (MathJax).
* **`starlit-core/content`** (`createStarlitCollections()`): Astro content collections (`docs` + `slides`) reading from `.synced/content/` when present, else `src/content/`.
* **`starlit-core/starlight`** (`mergeStarlightConfig(base)`): merges `.synced/starlight.config.json` on top of a site's base Starlight config (pass to `starlight(mergeStarlightConfig(base))`).
* **`starlit-core/slides`** (`starlitSlides()`): optional Reveal.js `/slides` and `/slides/[id]` routes backed by the `slides` collection.
* **`starlit-core/viz`**: shared `manifest.json` contract (`ManifestEntry`, `loadManifest`, `resolveManifestEntryUrl`) for non-Astro static HTML huts like `astrohut`.
* **`template/`**: minimal starter site (docs + slides) that also serves as a local test fixture.

## Install in a consumer site

```json
"dependencies": {
  "starlit-core": "file:../starlit-core"
}
```
(Or `"github:aliraeini/starlit-core#main"` once pushed.)

## Starter template

Copy `template/` to start a standalone docs + slides site:

```bash
cp -r starlit-core/template my-docs
cd my-docs
pnpm install
pnpm dev
```
