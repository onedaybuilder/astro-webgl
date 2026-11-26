// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sanity from '@sanity/astro';
import { projectId, dataset, apiVersion } from './src/sanity/env';

// https://astro.build/config
export default defineConfig({
	integrations: [
		sanity({
			projectId,
			dataset,
			apiVersion,
			// The site is built statically, so always read fresh content at build time.
			useCdn: false,
			// Sanity Studio is embedded in the site at /studio.
			studioBasePath: '/studio',
		}),
		// Only used by the embedded Sanity Studio; the public pages ship no React.
		react(),
	],
	vite: {
		// The 3D viewer's Web Worker is bundled as an ES module (it's created with { type: 'module' }).
		worker: { format: 'es' },
	},
});
