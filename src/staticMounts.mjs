import fs from 'node:fs/promises';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Normalize a mount entry into { prefix, dir, copyOnBuild }.
 * @param {string} mountPath
 * @param {string | { dir?: string; copyOnBuild?: boolean } | undefined} spec
 */
function normalizeMount(mountPath, spec) {
	if (!spec) return null;
	const dir = typeof spec === 'string' ? spec : spec.dir;
	if (!dir) return null;
	const copyOnBuild = typeof spec === 'string' ? true : spec.copyOnBuild !== false;
	const prefix = ('/' + mountPath.replace(/^\/+|\/+$/g, '')).replace(/^\/\/+/, '/');
	return { prefix, dir: path.resolve(dir), copyOnBuild };
}

/**
 * Serve external static folders (like ../public or non-Astro huts like astrohut's HUT_VIZ)
 * during `astro dev`, and optionally copy them into `dist/` on `astro build`.
 *
 * @param {Record<string, string | { dir?: string; copyOnBuild?: boolean } | undefined>} mounts
 * @returns {import('astro').AstroIntegration}
 */
export function staticMounts(mounts = {}) {
	const entries = Object.entries(mounts)
		.map(([k, v]) => normalizeMount(k, v))
		.filter(Boolean)
		// Match more specific prefixes (e.g. /viz) before root (/)
		.sort((a, b) => b.prefix.length - a.prefix.length);

	return {
		name: 'starlit-static-mounts',
		hooks: {
			'astro:server:setup': ({ server }) => {
				if (entries.length === 0) return;
				server.middlewares.use((req, res, next) => {
					if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
					const urlPath = decodeURIComponent(req.url.split('?')[0]);

					for (const { prefix, dir } of entries) {
						if (!existsSync(dir)) continue;
						let rel;
						if (prefix === '/') {
							rel = urlPath.replace(/^\/+/, '');
						} else if (urlPath === prefix || urlPath.startsWith(prefix + '/')) {
							rel = urlPath.slice(prefix.length).replace(/^\/+/, '');
						} else {
							continue;
						}

						let filePath = path.resolve(dir, rel || 'index.html');
						if (existsSync(filePath) && statSync(filePath).isDirectory()) {
							filePath = path.join(filePath, 'index.html');
						}
						if (
							(filePath === dir || filePath.startsWith(dir + path.sep)) &&
							existsSync(filePath) &&
							statSync(filePath).isFile()
						) {
							createReadStream(filePath).pipe(res);
							return;
						}
					}
					next();
				});
			},

			'astro:build:done': async ({ dir: outDirUrl }) => {
				const outDir = fileURLToPath(outDirUrl);
				for (const { prefix, dir, copyOnBuild } of entries) {
					if (!copyOnBuild || !existsSync(dir)) continue;
					const dest = prefix === '/' ? outDir : path.join(outDir, prefix.replace(/^\/+/, ''));
					await fs.mkdir(dest, { recursive: true });
					await fs.cp(dir, dest, { recursive: true, force: false });
				}
			},
		},
	};
}
