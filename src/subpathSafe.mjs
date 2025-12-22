import fs from 'node:fs/promises';

/**
 * Make a static Astro build portable across root (/) and reverse-proxy sub-paths (/gitent/, /hut/):
 * - Adds `astro-relative-links` for HTML/CSS links
 * - Rewrites `404.html` links back to root-absolute (served at arbitrary depth)
 * - Sets Vite `renderBuiltUrl` so JS-referenced assets (e.g. WASM) resolve relative to the chunk
 *
 * @returns {import('astro').AstroIntegration}
 */
export function subpathSafe() {
	return {
		name: 'starlit-subpath-safe',
		hooks: {
			'astro:config:setup': async ({ updateConfig }) => {
				const { default: relativeLinks } = await import('astro-relative-links');
				const fix404Links = {
					name: 'starlit-fix-404-links',
					hooks: {
						'astro:config:setup': ({ updateConfig: nestedUpdate }) => {
							nestedUpdate({
								integrations: [
									{
										name: 'starlit-fix-404-links-done',
										hooks: {
											'astro:build:done': async ({ dir }) => {
												const f = new URL('404.html', dir);
												try {
													const html = await fs.readFile(f, 'utf8');
													await fs.writeFile(f, html.replace(/ (href|src)="\.\//g, ' $1="/'));
												} catch {
													// Site may not emit a 404.html
												}
											},
										},
									},
								],
							});
						},
					},
				};

				updateConfig({
					integrations: [relativeLinks(), fix404Links],
					vite: {
						experimental: {
							renderBuiltUrl: (_filename, { hostType }) =>
								hostType === 'js' ? { relative: true } : undefined,
						},
					},
				});
			},
		},
	};
}
