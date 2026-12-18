import { CanvasTexture, RepeatWrapping } from 'three';

// A single transparent tile, scrolled over the glass behind the window frame.
export function rainTexture() {
	const tile = document.createElement('canvas');
	tile.width = tile.height = 256;
	const ctx = tile.getContext('2d')!;
	ctx.lineWidth = 1.45;
	ctx.lineCap = 'round';
	for (let i = 1; i <= 94; i++) {
		const x = (i * 159.7) % 256;
		const y = (i * i * 43.7) % 256;
		const length = 3 + (i % 10);
		ctx.strokeStyle = 'rgba(238,248,255,' + (0.35 + (i % 5) / 10) + ')';
		for (const offset of [0, -256]) {
			ctx.beginPath();
			ctx.moveTo(x, y + offset);
			ctx.lineTo(x - length * 0.14, y + offset + length);
			ctx.stroke();
		}
	}
	const texture = new CanvasTexture(tile);
	texture.wrapT = RepeatWrapping;
	return texture;
}
