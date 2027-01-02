import {
	PerspectiveCamera,
	SRGBColorSpace,
	WebGLRenderTarget,
	type WebGLRenderer,
	type Scene
} from 'three';

export interface Composition {
	mm: number;
	yaw: number;
	pitch: number;
	frameScale: number;
}

// The viewfinder sees the shared room (layer 0) and the cutaway walls, but
// never the photographer or their contact shadow. The mirror sees the
// character layer separately and composites its texture onto the shared glass.
export const CHARACTER_LAYER = 1;
export const INTERIOR_LAYER = 2;
export const OVERVIEW_ONLY_LAYER = 3;

// A 3:2 crop from a virtual APS-C camera inside the room.
// Reuse the room's renderer, lights and meshes. Read back only on a change of composition.
export function viewfinder(renderer: WebGLRenderer, scene: Scene, lowPower: boolean) {
	const camera = new PerspectiveCamera(45, 1.5, 0.03, 30);
	camera.layers.enable(INTERIOR_LAYER);
	camera.position.set(1.55, 1.56, 1.38);
	const target = new WebGLRenderTarget(1, 1, {
		colorSpace: SRGBColorSpace,
		samples: lowPower ? 0 : 4
	});
	let pixels = new Uint8Array();
	const buffer = document.createElement('canvas');
	const surface = buffer.getContext('2d')!;
	return {
		draw(canvas: HTMLCanvasElement, frame: Composition) {
			const { width, height } = canvas;
			if (width !== target.width || height !== target.height) {
				target.setSize(width, height);
				buffer.width = width;
				buffer.height = height;
				pixels = new Uint8Array(width * height * 4);
			}
			camera.zoom = frame.frameScale;
			camera.fov = (2 * Math.atan(15.6 / (2 * frame.mm)) * 180) / Math.PI;
			camera.rotation.set(frame.pitch, frame.yaw, 0, 'YXZ');
			camera.updateProjectionMatrix();
			const previous = renderer.getRenderTarget();
			try {
				renderer.setRenderTarget(target);
				renderer.render(scene, camera);
				renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
			} finally {
				renderer.setRenderTarget(previous);
			}
			surface.putImageData(
				new ImageData(new Uint8ClampedArray(pixels.buffer), width, height),
				0,
				0
			);
			const ctx = canvas.getContext('2d')!;
			ctx.fillStyle = '#ecebdf';
			ctx.fillRect(0, 0, width, height);
			ctx.save();
			ctx.translate(0, height);
			ctx.scale(1, -1);
			ctx.drawImage(buffer, 0, 0);
			ctx.restore();
		},
		dispose() {
			target.dispose();
		}
	};
}

export function mountPrint(source: HTMLImageElement) {
	const image = document.createElement('canvas');
	image.width = 512;
	image.height = 380;
	const ctx = image.getContext('2d')!;
	ctx.fillStyle = '#fff9e9';
	ctx.fillRect(0, 0, 512, 380);
	ctx.drawImage(source, 16, 16, 480, 320);
	ctx.fillStyle = '#b63827';
	ctx.beginPath();
	ctx.arc(256, 16, 13, 0, 2 * Math.PI);
	ctx.fill();
	return image;
}
