import fs from 'node:fs';
import path from 'node:path';

function loadSyncedConfig() {
	const syncedPath = path.resolve(process.cwd(), '.synced/starlight.config.json');
	if (!fs.existsSync(syncedPath)) return null;
	return JSON.parse(fs.readFileSync(syncedPath, 'utf8'));
}

/**
 * Merge any synced `.synced/starlight.config.json` from an external `../content`
 * directory on top of the site's base Starlight config object.
 *
 * Pass the result to `starlight(mergeStarlightConfig(base))` in the consuming project.
 *
 * @template {Record<string, any>} T
 * @param {T} base
 * @returns {T}
 */
export function mergeStarlightConfig(base) {
	const ext = loadSyncedConfig();
	if (!ext) return base;

	return {
		...base,
		...ext,
		customCss: [...(base.customCss ?? []), ...(ext.customCss ?? [])],
		head: [...(base.head ?? []), ...(ext.head ?? [])],
		components: { ...base.components, ...ext.components },
	};
}
