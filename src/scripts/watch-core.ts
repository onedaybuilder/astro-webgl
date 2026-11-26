// The three.js watch scene. It never touches the DOM, so it can run either inside a
// Web Worker (on an OffscreenCanvas) or on the main thread as a fallback.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface WatchSceneOptions {
	canvas: HTMLCanvasElement | OffscreenCanvas;
	width: number;
	height: number;
	pixelRatio: number;
	reduceMotion: boolean;
	/** Called after the first frame with the model has been drawn. */
	onReady?: () => void;
	onError?: (error: unknown) => void;
}

export interface WatchScene {
	/** Parse and show the model (the .glb file's bytes). */
	load(model: ArrayBuffer): void;
	resize(width: number, height: number, pixelRatio: number): void;
	/** Pointer position over the stage, each axis from -1 to 1. */
	setPointer(x: number, y: number): void;
	setVisible(visible: boolean): void;
	dispose(): void;
}

/** Thrown when WebGL works but only in software (no usable GPU): the still image is better there. */
export class UnsupportedGpuError extends Error {
	name = 'UnsupportedGpuError';
}

function createRenderer(canvas: HTMLCanvasElement | OffscreenCanvas) {
	let renderer: THREE.WebGLRenderer;
	try {
		// Refuses to create a context if the browser would fall back to slow software rendering.
		renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, failIfMajorPerformanceCaveat: true });
	} catch (err) {
		// Distinguish "WebGL works, but only slowly" (keep the still) from "no WebGL here at all"
		// (e.g. an older browser without WebGL in workers; the caller may retry on the main thread).
		const probe = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : null;
		if (probe && (probe.getContext('webgl2') || probe.getContext('webgl'))) {
			throw new UnsupportedGpuError('Only software WebGL is available');
		}
		throw err;
	}
	const gl = renderer.getContext();
	const info = gl.getExtension('WEBGL_debug_renderer_info');
	const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
	if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) {
		renderer.dispose();
		throw new UnsupportedGpuError(`Software renderer: ${name}`);
	}
	return renderer;
}

export function createWatchScene(o: WatchSceneOptions): WatchScene {
	let disposed = false;

	const renderer = createRenderer(o.canvas);
	renderer.toneMapping = THREE.ACESFilmicToneMapping;

	const scene = new THREE.Scene();
	const pmrem = new THREE.PMREMGenerator(renderer);
	const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
	scene.environment = envMap;
	pmrem.dispose();

	// The static poster in the hero was rendered with this exact camera, so the first
	// 3D frame lines up with it. Don't change one without re-rendering the other.
	const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
	camera.position.set(0, 0, 4);

	const pivot = new THREE.Group();
	scene.add(pivot);

	const resize = (width: number, height: number, pixelRatio: number) => {
		renderer.setPixelRatio(pixelRatio);
		renderer.setSize(width, height, false); // false: never touch canvas.style (absent on OffscreenCanvas)
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
	};
	resize(o.width, o.height, o.pixelRatio);

	let loaded = false;
	let readyReported = false;
	let timer: THREE.Timer | null = null;

	const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
	const load = (bytes: ArrayBuffer) =>
		loader.parse(
			bytes,
			'',
			(gltf) => {
				if (disposed) return;
				// Center the model and scale it to a unit size so any export fits the frame.
				const model = gltf.scene;
				const box = new THREE.Box3().setFromObject(model);
				const size = box.getSize(new THREE.Vector3()).length();
				model.position.sub(box.getCenter(new THREE.Vector3()));
				pivot.scale.setScalar(2 / size);
				pivot.add(model);
				loaded = true;
				timer = new THREE.Timer(); // start the spin clock now, from the poster's angle
			},
			(err) => o.onError?.(err),
		);

	const pointer = { x: 0, y: 0 };
	let visible = true;

	renderer.setAnimationLoop((time) => {
		if (!visible || !loaded || !timer) return;
		timer.update(time);
		const spin = o.reduceMotion ? 0 : timer.getElapsed() * 0.3;
		pivot.rotation.y += (spin + pointer.x * 0.4 - pivot.rotation.y) * 0.08;
		pivot.rotation.x += (pointer.y * 0.2 - pivot.rotation.x) * 0.08;
		renderer.render(scene, camera);
		if (!readyReported) {
			readyReported = true;
			o.onReady?.();
		}
	});

	return {
		load,
		resize,
		setPointer(x, y) {
			pointer.x = x;
			pointer.y = y;
		},
		setVisible(v) {
			visible = v;
		},
		dispose() {
			disposed = true;
			renderer.setAnimationLoop(null);
			pivot.traverse((obj) => {
				if (obj instanceof THREE.Mesh) {
					obj.geometry.dispose();
					const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
					for (const m of materials) {
						for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
						m.dispose();
					}
				}
			});
			envMap.dispose();
			renderer.dispose();
		},
	};
}
