import { existsSync } from 'node:fs';
import { defineCollection, z } from 'astro:content';
import { docsSchema } from '@astrojs/starlight/schema';
import { glob } from 'astro/loaders';

function getCollectionPathFromRoot(collection, { root, srcDir }) {
	const syncedPath = `.synced/content/${collection}`;
	if (existsSync(syncedPath)) return syncedPath;
	const src = typeof srcDir === 'string' ? srcDir : srcDir.pathname;
	const rt = typeof root === 'string' ? root : root.pathname;
	return src.replace(rt, '') + 'content/' + collection;
}

/**
 * Create the standard Starlit content collections (`docs` + `slides`), reading from
 * `.synced/content/<name>` when external content was synced, else `src/content/<name>`.
 *
 * @param {{ slides?: boolean }} [opts]
 */
export function createStarlitCollections(opts = {}) {
	const { slides = true } = opts;
	const collections = {
		docs: defineCollection({
			loader: {
				name: 'starlight-docs-loader',
				load: (context) =>
					glob({
						pattern: '**/[^_]*.(md|mdx)',
						base: getCollectionPathFromRoot('docs', context.config),
					}).load(context),
			},
			schema: docsSchema(),
		}),
	};

	if (slides) {
		collections.slides = defineCollection({
			loader: {
				name: 'slides-loader',
				load: (context) => {
					const base = getCollectionPathFromRoot('slides', context.config);
					if (!existsSync(base)) return;
					return glob({
						pattern: '**/[^_]*.(md|mdx)',
						base,
					}).load(context);
				},
			},
			schema: z.object({
				title: z.string(),
				description: z.string().optional(),
				authors: z.array(z.string()).default([]),
				publishedAt: z.string().optional(),
				draft: z.boolean().default(false),
			}),
		});
	}

	return collections;
}
