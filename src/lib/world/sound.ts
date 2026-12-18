// Filtered noise with a slow swell. Start only in a user gesture, never on page load.
export function rainSound() {
	const context = new AudioContext();
	const buffer = context.createBuffer(1, context.sampleRate * 5, context.sampleRate);
	const channel = buffer.getChannelData(0);
	for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
	const noise = context.createBufferSource();
	noise.buffer = buffer;
	noise.loop = true;
	const filter = context.createBiquadFilter();
	filter.type = 'lowpass';
	filter.frequency.value = 1800;
	const gain = context.createGain();
	gain.gain.value = 0.13;
	const swell = context.createOscillator();
	swell.frequency.value = 0.12;
	const depth = context.createGain();
	depth.gain.value = 0.024;
	swell.connect(depth).connect(gain.gain);
	noise.connect(filter).connect(gain).connect(context.destination);
	swell.start();
	noise.start();
	return context;
}
