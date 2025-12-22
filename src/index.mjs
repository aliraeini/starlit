import { syncContent } from './syncContent.mjs';
import { staticMounts } from './staticMounts.mjs';
import { subpathSafe } from './subpathSafe.mjs';

export { syncContent } from './syncContent.mjs';
export { staticMounts } from './staticMounts.mjs';
export { subpathSafe } from './subpathSafe.mjs';

/**
 * Core Astro integration for Starlit / Astroject sites.
 *
 * @param {{
 *   sync?: boolean;
 *   contentDir?: string;
 *   strictImages?: boolean;
 *   subpathSafe?: boolean;
 *   math?: boolean;
 *   staticMounts?: Record<string, string | { dir?: string; copyOnBuild?: boolean } | undefined>;
 * }} [opts]
 * @returns {import('astro').AstroIntegration}
 */
export default function starlitCore(opts = {}) {
	const {
		sync = false,
		contentDir,
		strictImages = false,
		subpathSafe: enableSubpathSafe = false,
		math = false,
		staticMounts: mounts = {},
	} = opts;

	return {
		name: 'starlit-core',
		hooks: {
			'astro:config:setup': async ({ updateConfig }) => {
				if (sync) {
					await syncContent({ contentDir, strictImages });
				}

				/** @type {import('astro').AstroIntegration[]} */
				const integrations = [];
				if (Object.keys(mounts).length > 0) {
					integrations.push(staticMounts(mounts));
				}
				if (enableSubpathSafe) {
					integrations.push(subpathSafe());
				}

				/** @type {Record<string, unknown>} */
				const patch = {};
				if (integrations.length > 0) patch.integrations = integrations;

				if (math) {
					const [{ default: remarkMath }, { default: rehypeMathjax }] = await Promise.all([
						import('remark-math'),
						import('rehype-mathjax'),
					]);
					patch.markdown = {
						remarkPlugins: [remarkMath],
						rehypePlugins: [rehypeMathjax],
					};
				}

				if (Object.keys(patch).length > 0) {
					updateConfig(patch);
				}
			},
		},
	};
}
