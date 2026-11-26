// Main-thread side of the 3D viewer. Prefers rendering in a Web Worker via OffscreenCanvas;
// falls back to the main thread if the browser can't. Either way it forwards size,
// pointer and visibility to the scene.
import type { WatchScene } from './watch-core';
import type { FromWorker, ToWorker } from './watch-worker';

interface Options {
	modelUrl: string;
	/** Called once the first 3D frame is on screen (time to fade out the still image). */
	onReady: () => void;
}

type SceneControls = Pick<WatchScene, 'resize' | 'setPointer' | 'setVisible' | 'dispose'>;

const pixelRatio = () => Math.min(devicePixelRatio, 2);

export function mountWatch(stage: HTMLElement, { modelUrl, onReady }: Options): () => void {
	let canvas = stage.querySelector('canvas')!;
	const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const size = () => {
		const r = stage.getBoundingClientRect();
		return { width: Math.max(1, r.width), height: Math.max(1, r.height) };
	};
	const warn = (err: unknown) => console.warn('3D viewer unavailable; keeping the still image.', err);

	// Start the download straight away, in parallel with the worker starting up.
	// Cancelled if the GPU turns out to be too weak.
	const download = new AbortController();
	const fetchModel = () =>
		fetch(modelUrl, { signal: download.signal }).then((r) => {
			if (!r.ok) throw new Error(`${r.status} loading ${modelUrl}`);
			return r.arrayBuffer();
		});
	const model = fetchModel();
	model.catch(() => {}); // handled where it's awaited; avoid an unhandled rejection if aborted

	let scene: SceneControls | null = null;

	const startOnMainThread = async (bytes: Promise<ArrayBuffer>) => {
		const { createWatchScene } = await import('./watch-core');
		const main = createWatchScene({ canvas, ...size(), pixelRatio: pixelRatio(), reduceMotion, onReady, onError: warn });
		scene = main;
		main.load(await bytes);
	};

	const supportsWorker = typeof Worker !== 'undefined' && 'transferControlToOffscreen' in canvas;
	if (supportsWorker) {
		const worker = new Worker(new URL('./watch-worker.ts', import.meta.url), { type: 'module' });
		const send = (msg: ToWorker, transfer: Transferable[] = []) => worker.postMessage(msg, transfer);
		let done = false; // worker abandoned (fell back or unsupported)

		const fallBack = (reason: unknown) => {
			if (done) return;
			done = true;
			console.warn('3D worker unavailable, rendering on the main thread instead:', reason);
			worker.terminate();
			// The old canvas belongs to the dead worker now; swap in a fresh one.
			const fresh = canvas.cloneNode() as HTMLCanvasElement;
			canvas.replaceWith(fresh);
			canvas = fresh;
			// If the bytes were already handed to the worker, download again (it's cached by then).
			startOnMainThread(model.then((b) => (b.byteLength ? b : fetchModel()))).catch((err) => {
				if (err?.name === 'UnsupportedGpuError') download.abort();
				warn(err);
			});
		};

		worker.onmessage = async (e: MessageEvent<FromWorker>) => {
			const msg = e.data;
			if (msg.type === 'gpu-ok') {
				try {
					const bytes = await model;
					if (!done) send({ type: 'model', model: bytes }, [bytes]);
				} catch (err) {
					warn(err);
				}
			} else if (msg.type === 'ready') {
				onReady();
			} else if (msg.type === 'unsupported') {
				// Weak GPU: keep the still image, stop the download, and don't retry on the main thread.
				done = true;
				download.abort();
				worker.terminate();
			} else {
				fallBack(msg.message);
			}
		};
		worker.onerror = (e) => fallBack(e.message || 'worker failed to load');

		const offscreen = canvas.transferControlToOffscreen();
		send({ type: 'init', canvas: offscreen, ...size(), pixelRatio: pixelRatio(), reduceMotion }, [offscreen]);
		scene = {
			resize: (width, height, pr) => send({ type: 'resize', width, height, pixelRatio: pr }),
			setPointer: (x, y) => send({ type: 'pointer', x, y }),
			setVisible: (visible) => send({ type: 'visible', visible }),
			dispose: () => send({ type: 'dispose' }),
		};
	} else {
		startOnMainThread(model).catch((err) => {
			if (err?.name === 'UnsupportedGpuError') download.abort();
			warn(err);
		});
	}

	const resizeObserver = new ResizeObserver(() => {
		const { width, height } = size();
		scene?.resize(width, height, pixelRatio());
	});
	resizeObserver.observe(stage);

	// Only render while the hero is on screen.
	const visibilityObserver = new IntersectionObserver(([e]) => scene?.setVisible(e.isIntersecting));
	visibilityObserver.observe(stage);

	const onPointerMove = (e: PointerEvent) => {
		const r = stage.getBoundingClientRect();
		scene?.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
	};
	stage.addEventListener('pointermove', onPointerMove);

	return () => {
		download.abort();
		resizeObserver.disconnect();
		visibilityObserver.disconnect();
		stage.removeEventListener('pointermove', onPointerMove);
		scene?.dispose();
	};
}
