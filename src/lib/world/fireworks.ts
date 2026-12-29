import { CanvasTexture, SRGBColorSpace } from 'three';

// A small decorative, silent sky display. Coordinates are on the window pane,
// so the opaque building silhouettes and window mullions naturally mask it.
const size = 512;
const TAU = Math.PI * 2;
const shots = [
	{ x: 108, y: 165, r: 53, period: 5900, offset: 1540, color: ['#ffd47b', '#b75d17'] },
	{ x: 196, y: 125, r: 42, period: 7100, offset: 3510, color: ['#ff8f9d', '#c14962'] },
	{ x: 342, y: 158, r: 55, period: 6300, offset: 700, color: ['#9ce6e1', '#167c82'] },
	{ x: 425, y: 118, r: 46, period: 7800, offset: 5150, color: ['#c9bbff', '#6852a8'] }
];
const still = [1990, 1760, 870, 2230];
const smooth = (t: number) => t * t * (3 - 2 * t);

export function diwaliFireworksTexture() {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('Cannot paint Diwali sky');
	const ctx = context;
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	let previous = '';
	let frames = 0;

	function draw(time: number, night: boolean, animate: boolean) {
		// Render at most 20 distinct texture frames per second, or a fixed view
		// for reduced motion / low power. The colours adapt to the existing sky.
		const tick = animate ? Math.floor(time / 50) : -1;
		const key = `${tick}:${night}`;
		if (key === previous) return;
		previous = key;
		frames++;
		ctx.clearRect(0, 0, size, size);
		ctx.lineCap = 'round';
		for (const [i, shot] of shots.entries()) {
			const age = animate ? (tick * 50 + shot.offset) % shot.period : still[i];
			const hue = shot.color[night ? 0 : 1];
			const startX = shot.x + (i % 2 ? 19 : -19);
			const startY = 408 - (i % 2) * 20;
			if (age < 1200) {
				// A rising comet with a short, tapering spark trail.
				const p = smooth(age / 1200);
				const x = startX + (shot.x - startX) * p;
				const y = startY + (shot.y - startY) * p;
				const tail = Math.min(70, Math.max(10, (startY - y) * 0.32));
				const gradient = ctx.createLinearGradient(x, y, x, y + tail);
				gradient.addColorStop(0, night ? '#fff4c9' : hue);
				gradient.addColorStop(0.35, hue);
				gradient.addColorStop(1, hue + '00');
				ctx.globalAlpha = night ? 0.95 : 0.8;
				ctx.strokeStyle = gradient;
				ctx.lineWidth = 2.6;
				ctx.beginPath();
				ctx.moveTo(x, y);
				ctx.quadraticCurveTo(x - 4, y + tail * 0.5, x - (shot.x - startX) * 0.15, y + tail);
				ctx.stroke();
				ctx.fillStyle = night ? '#fff7d9' : hue;
				ctx.beginPath();
				ctx.arc(x, y, 3.2, 0, TAU);
				ctx.fill();
			} else if (age < 3500) {
				// Expanding coloured sparks with curved, gently falling tails.
				// The glow fades gradually rather than flashing the entire sky.
				const p = (age - 1200) / 2300;
				const expansion = 0.2 + 0.8 * (1 - (1 - p) ** 2);
				const fade = Math.sin((Math.min(1, p * 4 + 0.25) * Math.PI) / 2) * (1 - p) ** 0.85;
				for (let j = 0; j < 32; j++) {
					const a = (j * TAU) / 32 + i * 0.57;
					const r = shot.r * expansion * (0.63 + (j % 5) * 0.09);
					const fall = p * p * 19;
					const x = shot.x + Math.cos(a) * r;
					const y = shot.y + Math.sin(a) * r + fall;
					const back = Math.max(0, r - (8 + p * 5));
					ctx.globalAlpha = fade * (night ? 0.96 : 0.8);
					ctx.strokeStyle = hue;
					ctx.lineWidth = j % 3 === 0 ? 2.2 : 1.15;
					ctx.beginPath();
					ctx.moveTo(shot.x + Math.cos(a) * back, shot.y + Math.sin(a) * back + fall * 0.8);
					ctx.lineTo(x, y);
					ctx.stroke();
					ctx.fillStyle = night ? '#fff1d7' : hue;
					ctx.beginPath();
					ctx.arc(x, y, j % 4 === 0 ? 2.1 : 1.3, 0, TAU);
					ctx.fill();
				}
			}
		}
		// Low, distant firecracker fountains between the taller aerial bursts.
		for (const [i, x] of [64, 454].entries()) {
			for (let j = 0; j < 10; j++) {
				const p = animate ? ((tick * 50 + i * 720 + j * 137) % 1650) / 1650 : (j + 1) / 11;
				const dx = (j - 4.5) * 4.2 * p;
				const y = 340 - Math.sin(p * Math.PI) * (28 + (j % 3) * 10);
				ctx.globalAlpha = (1 - p) * (night ? 0.78 : 0.55);
				ctx.strokeStyle = night ? '#ffd88b' : '#b75d17';
				ctx.lineWidth = 1.7;
				ctx.beginPath();
				ctx.moveTo(x + dx * 0.78, y + 6);
				ctx.lineTo(x + dx, y);
				ctx.stroke();
			}
		}
		ctx.globalAlpha = 1;
		map.needsUpdate = true;
	}
	return {
		map,
		draw,
		get frames() {
			return frames;
		}
	};
}
