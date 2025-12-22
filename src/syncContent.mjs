#!/usr/bin/env node
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const VALID_MD_EXTS = new Set(['.md', '.mdx', '.markdown', '.mdown', '.mkdn', '.mkd', '.mdwn']);

async function getFiles(dir, visited = new Set()) {
	if (!existsSync(dir)) return [];
	let real;
	try {
		real = await fs.realpath(dir);
	} catch {
		return [];
	}
	if (visited.has(real)) return [];
	visited.add(real);

	const results = [];
	const entries = await fs.readdir(dir, { withFileTypes: true });
	for (const entry of entries) {
		if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
		const fullPath = path.join(dir, entry.name);
		let stat;
		try {
			stat = await fs.stat(fullPath); // follows symlinks
		} catch {
			console.warn(`[syncContent] Skipping broken symlink: ${fullPath}`);
			continue;
		}
		if (stat.isDirectory()) {
			results.push(...(await getFiles(fullPath, visited)));
		} else if (stat.isFile()) {
			results.push(fullPath);
		}
	}
	return results;
}

function formatLabel(name) {
	return name
		.replace(/[-_]+/g, ' ')
		.replace(/([a-z])([A-Z])/g, '$1 $2')
		.replace(/\b\w/g, (c) => c.toUpperCase())
		.trim();
}

function ensureFrontmatterTitle(content, filePath) {
	const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
	if (fmMatch && /^title\s*:/m.test(fmMatch[1])) {
		return content;
	}

	const body = fmMatch ? content.slice(fmMatch[0].length) : content;
	const headingMatch = body.match(/^#\s+(.+)$/m);
	const ext = path.extname(filePath);
	const rawTitle = headingMatch?.[1]?.trim() || formatLabel(path.basename(filePath, ext));
	const title = rawTitle.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

	if (fmMatch) {
		const sepEnd = content.indexOf('\n');
		return content.slice(0, sepEnd + 1) + `title: "${title}"\n` + content.slice(sepEnd + 1);
	}
	return `---\ntitle: "${title}"\n---\n\n${content}`;
}

function checkRelativeImages(content, mdFile, relPath) {
	const cleaned = content
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/```[\s\S]*?```/g, '')
		.replace(/`[^`\n]+`/g, '');

	const missing = [];
	const check = (imgPath) => {
		if (!imgPath || /^(https?:|data:)?\/\//.test(imgPath) || imgPath.startsWith('/') || imgPath.startsWith('@')) {
			return;
		}
		const cleanPath = imgPath.split('#')[0].split('?')[0];
		const fullImgPath = path.resolve(path.dirname(mdFile), cleanPath);
		if (!existsSync(fullImgPath)) {
			missing.push({ imgPath, fullImgPath });
		}
	};

	for (const m of cleaned.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)) check(m[1].trim());
	for (const m of cleaned.matchAll(/<img\s+[^>]*src=["']([^"']+)["']/gi)) check(m[1].trim());

	for (const { imgPath, fullImgPath } of missing) {
		console.warn(`[syncContent] Missing relative image in ${relPath}: "${imgPath}" (${fullImgPath})`);
	}
	return missing.length;
}

async function syncTree(sourceDir, syncedContentDir, { depth1Dirs, depth1Files }) {
	const files = await getFiles(sourceDir);
	const docsRoot = path.join(sourceDir, 'docs');
	let missingImageCount = 0;

	for (const file of files) {
		const rel = path.relative(sourceDir, file);
		if (rel === 'starlight.config.json') continue;

		const parts = rel.split(path.sep);
		const isDoc = parts[0] === 'docs';
		const ext = path.extname(file).toLowerCase();

		if (isDoc) {
			const relToDocs = path.relative(docsRoot, file);
			const docParts = relToDocs.split(path.sep);
			if (docParts.length === 1) {
				if (VALID_MD_EXTS.has(ext) && !/^index\./i.test(docParts[0])) {
					depth1Files.add(docParts[0]);
				}
			} else {
				depth1Dirs.add(docParts[0]);
			}
		}

		const destPath = path.join(syncedContentDir, rel);
		await fs.mkdir(path.dirname(destPath), { recursive: true });

		if (isDoc && VALID_MD_EXTS.has(ext)) {
			let text = await fs.readFile(file, 'utf8');
			missingImageCount += checkRelativeImages(text, file, rel);
			text = ensureFrontmatterTitle(text, file);
			await fs.writeFile(destPath, text, 'utf8');
		} else {
			await fs.copyFile(file, destPath);
		}
	}
	return { count: files.length, missingImageCount };
}

/**
 * Sync built-in src/content + external ../content (or CONTENT_DIR) into .synced/.
 * @param {{ projectRoot?: string; contentDir?: string; strictImages?: boolean }} [opts]
 */
export async function syncContent(opts = {}) {
	if (process.env.SKIP_SYNC === '1') {
		console.log('[syncContent] SKIP_SYNC=1; keeping existing .synced/.');
		return;
	}

	const projectRoot = path.resolve(opts.projectRoot ?? process.cwd());
	const syncedDir = path.join(projectRoot, '.synced');
	const syncedContentDir = path.join(syncedDir, 'content');
	const syncedConfigPath = path.join(syncedDir, 'starlight.config.json');
	const builtinContentDir = path.join(projectRoot, 'src', 'content');

	const rawExternal = opts.contentDir ?? process.env.CONTENT_DIR;
	const externalContentDir = rawExternal
		? path.resolve(projectRoot, rawExternal)
		: path.resolve(projectRoot, '..', 'content');

	if (!existsSync(externalContentDir)) {
		if (existsSync(syncedDir)) {
			await fs.rm(syncedDir, { recursive: true, force: true });
		}
		console.log(`[syncContent] No external content dir at ${externalContentDir}; using built-in src/content.`);
		return;
	}

	console.log(`[syncContent] Syncing built-in + external content (${externalContentDir}) -> .synced/`);
	await fs.rm(syncedDir, { recursive: true, force: true });
	await fs.mkdir(syncedContentDir, { recursive: true });

	const depth1Dirs = new Set();
	const depth1Files = new Set();

	const builtinRes = await syncTree(builtinContentDir, syncedContentDir, { depth1Dirs, depth1Files });
	const extRes = await syncTree(externalContentDir, syncedContentDir, { depth1Dirs, depth1Files });
	const missingImageCount = builtinRes.missingImageCount + extRes.missingImageCount;

	if (missingImageCount > 0 && (opts.strictImages || process.env.STRICT_IMAGES === '1')) {
		console.error(`[syncContent] Failing because STRICT_IMAGES=1 (${missingImageCount} missing image(s)).`);
		process.exit(1);
	}

	const sidebarItems = [
		...Array.from(depth1Dirs)
			.sort()
			.map((dir) => ({
				label: formatLabel(dir),
				autogenerate: { directory: dir },
				collapsed: true,
			})),
		...Array.from(depth1Files)
			.sort()
			.map((f) => {
				const baseName = path.basename(f, path.extname(f));
				return {
					label: formatLabel(baseName),
					slug: baseName.toLowerCase(),
				};
			}),
	];

	let userConfig = {};
	const userConfigPath = path.join(externalContentDir, 'starlight.config.json');
	if (existsSync(userConfigPath)) {
		userConfig = JSON.parse(await fs.readFile(userConfigPath, 'utf8'));
	}

	const mergedConfig = {
		...userConfig,
		sidebar: userConfig.sidebar ?? sidebarItems,
	};
	await fs.writeFile(syncedConfigPath, JSON.stringify(mergedConfig, null, 2) + '\n', 'utf8');

	console.log(
		`[syncContent] Synced ${builtinRes.count} built-in + ${extRes.count} external file(s), ${mergedConfig.sidebar.length} sidebar group(s).`
	);
}

// Run when invoked directly as CLI (`starlit-sync` or `node .../syncContent.mjs`)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	syncContent().catch((err) => {
		console.error('[syncContent] Failed:', err);
		process.exit(1);
	});
}
