<script lang="ts">
	import { HOLIDAYS, HOLIDAY_NAMES, parseHolidayPreview } from '#lib/world/holidays.ts';
	import { defaultDebugOverrides, type RoomDebugOverrides } from '#lib/world/debug.ts';
	import type { RoomState } from '#lib/world/scene.ts';
	import type { SkyPhase } from '#lib/world/time.ts';

	let {
		value,
		state,
		diagnostics,
		onupdate,
		ontoggle,
		onclose
	}: {
		value: RoomDebugOverrides;
		state: RoomState | undefined;
		diagnostics: boolean;
		onupdate: (value: RoomDebugOverrides) => void;
		ontoggle: (value: boolean) => void;
		onclose: () => void;
	} = $props();
	const phases: SkyPhase[] = ['dawn', 'day', 'golden', 'dusk', 'night'];
</script>

<section class="room-debug" aria-labelledby="room-debug-title">
	<header>
		<h2 id="room-debug-title">Room debug</h2>
		<button class="close" aria-label="Close room debug" onclick={onclose}>×</button>
	</header>
	<label for="debug-holiday">Holiday</label>
	<select
		id="debug-holiday"
		value={value.holiday ?? 'auto'}
		onchange={(e) => onupdate({ ...value, holiday: parseHolidayPreview(e.currentTarget.value) })}
	>
		<option value="auto">Automatic calendar</option>
		<option value="none">Ordinary room</option>
		{#each HOLIDAYS as id (id)}<option value={id}>{HOLIDAY_NAMES[id]}</option>{/each}
	</select>
	<p class="effective">Active: {state?.holiday ? HOLIDAY_NAMES[state.holiday] : 'Ordinary room'}</p>

	<label for="debug-lighting">Lighting</label>
	<select
		id="debug-lighting"
		value={value.lighting ?? 'auto'}
		onchange={(e) =>
			onupdate({
				...value,
				lighting: phases.find((phase) => phase === e.currentTarget.value) ?? null
			})}
	>
		<option value="auto">Current Bengaluru time</option>
		{#each phases as phase (phase)}<option value={phase}
				>{phase === 'golden' ? 'Golden hour' : phase[0].toUpperCase() + phase.slice(1)}</option
			>{/each}
	</select>
	<p class="effective">Active: {state?.sky ?? '—'}</p>

	<label for="debug-weather">Weather</label>
	<select
		id="debug-weather"
		value={value.weather ?? 'auto'}
		onchange={(e) =>
			onupdate({
				...value,
				weather:
					e.currentTarget.value === 'rain'
						? 'rain'
						: e.currentTarget.value === 'clear'
							? 'clear'
							: null
			})}
	>
		<option value="auto">Current room weather</option>
		<option value="clear">Clear</option>
		<option value="rain">Rain</option>
	</select>
	<p class="effective">Active: {state?.rain ? 'Rain' : 'Clear'}</p>

	<label class="toggle"
		><input
			type="checkbox"
			checked={diagnostics}
			onchange={(e) => ontoggle(e.currentTarget.checked)}
		/> Rendering diagnostics</label
	>
	<button
		class="reset"
		onclick={() => {
			onupdate(defaultDebugOverrides());
			ontoggle(false);
		}}>Reset all overrides</button
	>
	<p class="note">Previews are local to this page and reset when reloaded.</p>
</section>

<style>
	.room-debug {
		position: fixed;
		z-index: 15;
		top: max(80px, calc(env(safe-area-inset-top) + 70px));
		right: var(--gutter);
		width: min(315px, calc(100vw - 32px));
		max-height: calc(100dvh - 100px);
		overflow: auto;
		padding: 14px 16px;
		box-sizing: border-box;
		background: #faf7ed;
		color: var(--color-ink);
		border: 1px solid #c9c4b6;
		border-radius: 14px;
		box-shadow: 0 16px 48px #1f2a2433;
		font: 0.875rem/1.4 var(--font-ui);
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	h2 {
		font: 500 1.25rem/1.3 var(--font-ui);
		margin: 0;
	}
	button {
		cursor: pointer;
	}
	.close {
		font-size: 1.5rem;
		width: 36px;
		height: 36px;
	}
	label {
		font-weight: 600;
		margin-top: 4px;
	}
	select,
	.reset {
		width: 100%;
		padding: 8px 10px;
		border: 1px solid #c9c4b6;
		border-radius: 7px;
		background: #fffdf7;
		color: var(--color-ink);
		font: inherit;
	}
	.effective,
	.note {
		color: var(--color-ink-soft);
		margin: 0;
		font-size: 0.75rem;
	}
	.toggle {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 0;
		font-weight: 400;
	}
	.reset {
		margin-top: 6px;
	}
	@media (max-width: 820px) {
		.room-debug {
			top: auto;
			bottom: max(12px, env(safe-area-inset-bottom));
			right: 12px;
			width: calc(100vw - 24px);
			max-height: 48dvh;
		}
	}
</style>
