// Runs the watch scene off the main thread. Parsing the model, uploading textures and
// rendering every frame all happen here, so the page itself stays responsive.
import { createWatchScene, UnsupportedGpuError, type WatchScene } from './watch-core';

export type ToWorker =
	| {
			/** Sent first, before the model has downloaded, so the GPU can be checked early. */
			type: 'init';
			canvas: OffscreenCanvas;
			width: number;
			height: number;
			pixelRatio: number;
			reduceMotion: boolean;
	  }
	| { type: 'model'; model: ArrayBuffer }
	| { type: 'resize'; width: number; height: number; pixelRatio: number }
	| { type: 'pointer'; x: number; y: number }
	| { type: 'visible'; visible: boolean }
	| { type: 'dispose' };

export type FromWorker =
	/** WebGL started on a real GPU: the page should send the model. */
	| { type: 'gpu-ok' }
	| { type: 'ready' }
	/** The GPU is too weak (software rendering): keep the still image, don't retry. */
	| { type: 'unsupported'; message: string }
	/** Something failed in the worker: the page may retry on the main thread. */
	| { type: 'error'; message: string };

// The DOM lib types `self` as Window; in a dedicated worker postMessage takes one argument.
const post = (msg: FromWorker) => (self as unknown as Worker).postMessage(msg);
const fail = (err: unknown) => post({ type: 'error', message: err instanceof Error ? err.message : String(err) });

let scene: WatchScene | null = null;

self.onmessage = (event: MessageEvent<ToWorker>) => {
	const msg = event.data;
	switch (msg.type) {
		case 'init':
			try {
				scene = createWatchScene({ ...msg, onReady: () => post({ type: 'ready' }), onError: fail });
				post({ type: 'gpu-ok' });
			} catch (err) {
				if (err instanceof UnsupportedGpuError) post({ type: 'unsupported', message: err.message });
				else fail(err); // e.g. no WebGL on OffscreenCanvas in this browser
			}
			break;
		case 'model':
			scene?.load(msg.model);
			break;
		case 'resize':
			scene?.resize(msg.width, msg.height, msg.pixelRatio);
			break;
		case 'pointer':
			scene?.setPointer(msg.x, msg.y);
			break;
		case 'visible':
			scene?.setVisible(msg.visible);
			break;
		case 'dispose':
			scene?.dispose();
			self.close();
			break;
	}
};
