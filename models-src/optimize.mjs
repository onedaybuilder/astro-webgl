// Optimizes the Sketchfab watch for the web.
//
//   node models-src/optimize.mjs [out.glb] [--detail-size 256] [--color-size 1024] [--position-bits 12] [--drop-tangents]
//
// Same steps as `gltf-transform optimize`, plus control over texture sizes per material slot:
// colour/emissive maps (what you actually see) stay sharper than detail maps
// (normal/roughness/occlusion), which tolerate lower resolution.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
	dedup, instance, palette, flatten, join, weld, simplify, resample, prune, sparse,
	textureCompress, meshopt,
} from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const arg = (name, fallback) => {
	const i = process.argv.indexOf(`--${name}`);
	return i > -1 ? Number(process.argv[i + 1]) : fallback;
};
const input = fileURLToPath(new URL('./apple_watch_ultra_2/scene.gltf', import.meta.url));
const output = process.argv[2] && !process.argv[2].startsWith('--')
	? process.argv[2]
	: fileURLToPath(new URL('../src/assets/models/watch.glb', import.meta.url));
// 256 px detail maps are invisible at the hero's framing (tested by pixel diff); only extreme close-ups differ.
const detailSize = arg('detail-size', 256);
const colorSize = arg('color-size', 1024);
const positionBits = arg('position-bits', 12);
const normalBits = arg('normal-bits', 8);
// Off by default: without stored tangents the band's woven normal map shades visibly differently.
const dropTangents = process.argv.includes('--drop-tangents');

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

const io = new NodeIO()
	.registerExtensions(ALL_EXTENSIONS)
	.registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const doc = await io.read(input);

await doc.transform(
	dedup(),
	instance(),
	palette(),
	flatten(),
	join(),
	weld(),
	// Very gentle: stronger settings visibly chipped the case edges in testing.
	simplify({ simplifier: MeshoptSimplifier, error: 0.0001 }),
	resample(),
	// Optional: three.js can derive tangents in the shader (saves ~80 KB), but this model's
	// band then looks lighter and more stripy, so stored tangents are kept unless asked.
	(document) => {
		if (!dropTangents) return;
		for (const mesh of document.getRoot().listMeshes())
			for (const prim of mesh.listPrimitives()) prim.setAttribute('TANGENT', null);
	},
	// keepAttributes: false also drops UV sets no material reads.
	prune({ keepAttributes: false }),
	sparse(),
	// Detail maps: surface bumps and roughness read fine at lower resolution.
	textureCompress({
		encoder: sharp,
		targetFormat: 'webp',
		slots: /^(normalTexture|occlusionTexture|metallicRoughnessTexture)$/,
		resize: [detailSize, detailSize],
		quality: 80,
	}),
	// Colour and screen maps: what the eye actually notices, so keep them sharper.
	textureCompress({
		encoder: sharp,
		targetFormat: 'webp',
		slots: /^(baseColorTexture|emissiveTexture)$/,
		resize: [colorSize, colorSize],
		quality: 85,
	}),
	meshopt({
		encoder: MeshoptEncoder,
		level: 'high',
		// 12 bits over a ~7 cm watch is ~0.02 mm per step: invisible at any zoom we use.
		quantizePosition: positionBits,
		quantizeNormal: normalBits,
	}),
);

await io.write(output, doc);
console.log(`${output} (${(statSync(output).size / 1024 / 1024).toFixed(2)} MB)`);
