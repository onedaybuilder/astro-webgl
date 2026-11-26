import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { visionTool } from '@sanity/vision';
import { schemaTypes } from './src/sanity/schemaTypes';
import { projectId, dataset, apiVersion } from './src/sanity/env';

export default defineConfig({
	name: 'horolo',
	title: 'Horolo',
	projectId,
	dataset,
	plugins: [structureTool(), visionTool({ defaultApiVersion: apiVersion })],
	schema: { types: schemaTypes },
});
