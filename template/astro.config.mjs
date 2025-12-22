// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlitCore from 'starlit-core';
import { mergeStarlightConfig } from 'starlit-core/starlight';
import starlitSlides from 'starlit-core/slides';

export default defineConfig({
	integrations: [
		starlight(mergeStarlightConfig({
			title: 'My Docs',
			sidebar: [],
		})),
		starlitCore({
			contentDir: './content',
			math: true,
			staticMounts: {
				'/': { dir: '../public', copyOnBuild: true },
			},
		}),
		starlitSlides(),
	],
});
