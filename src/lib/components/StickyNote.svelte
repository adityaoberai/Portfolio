<script lang="ts">
	import '@fontsource/caveat/latin-500.css';
	import { onMount } from 'svelte';

	let ready = $state(false);
	onMount(() => {
		ready = true;
	});

	let message = $state('');
	let name = $state('');
	let email = $state('');
	let sending = $state(false);
	let sent = $state(false);
	let error = $state('');
	async function send(event: SubmitEvent) {
		event.preventDefault();
		if (sending || sent) return;
		if (!message.trim()) {
			error = 'Write a few words first.';
			return;
		}
		sending = true;
		error = '';
		try {
			const response = await fetch('/world/note', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					message: message.trim(),
					name: name.trim() || undefined,
					email: email.trim() || undefined
				})
			});
			if (response.status === 204) {
				message = name = email = '';
				sent = true;
			} else if (response.status === 400)
				error = 'Check the note and email address, then try again.';
			else if (response.status === 429)
				error = 'Too many notes in a short time. Try again in a minute.';
			else error = 'I couldn’t save your note. Please try again.';
		} catch {
			error = 'I couldn’t confirm delivery. Check your connection and try again.';
		} finally {
			sending = false;
		}
	}
</script>

<section aria-labelledby="note-title">
	<h3 id="note-title">
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			width="16"
			height="16"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linejoin="round"
		>
			<path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
		</svg>
		Leave me a private note
	</h3>
	{#if sent}
		<p class="thanks" role="status">Thanks for writing!<br />Your note is with me.</p>
	{:else}
		<noscript>Please enable JavaScript to send a note, or email me instead.</noscript>
		<form method="post" onsubmit={send} autocomplete="off">
			<span class="greeting">Dear Aditya,</span>
			<textarea
				aria-labelledby="note-title"
				aria-describedby="note-privacy"
				bind:value={message}
				required
				maxlength="2000"
				rows="3"
				readonly={sending}
				disabled={!ready}
				placeholder="Write a few words here…"
			></textarea>
			<div class="signature">
				<label
					>Name (optional)<input
						type="text"
						bind:value={name}
						maxlength="100"
						readonly={sending}
						disabled={!ready}
					/></label
				>
				<label
					>Email (optional)<input
						type="email"
						bind:value={email}
						maxlength="254"
						readonly={sending}
						disabled={!ready}
						pattern="[^\s@]+@[^\s@]+\.[^\s@]+"
					/></label
				>
			</div>
			<p id="note-privacy">Only I can read it. Leave your email if you’d like a reply.</p>
			{#if error}<p role="alert">{error}</p>{/if}
			<button disabled={sending || !ready}>
				{sending ? 'Sending…' : 'Send private note'}
				<svg
					aria-hidden="true"
					width="18"
					height="18"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.8"
					stroke-linecap="round"
					stroke-linejoin="round"><path d="M3 11 21 3l-7 18-3-7-8-3Zm8 3L21 3" /></svg
				>
			</button>
		</form>
	{/if}
</section>

<style>
	section {
		container-type: inline-size;
		position: relative;
		isolation: isolate;
		filter: drop-shadow(1px 3px 2px #553d1c24) drop-shadow(2px 10px 9px #513b1a14);
		width: calc(100% - 12px);
		max-width: 455px;
		margin: 32px auto 30px;
		padding: 29px clamp(16px, 5%, 30px) 24px;
		color: #39391f;
		font: 500 0.86rem/1.4 var(--font-ui);
	}
	/* Tilt the paper independently so the text and caret stay sharp. */
	section::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		transform: rotate(-1.1deg);
		background:
			linear-gradient(135deg, #dfbb52 50%, transparent 50%) bottom right / 25px 25px no-repeat,
			linear-gradient(173deg, #ffe783, #fff3a5 18%, #fff2a1 72%, #ffe881);
		clip-path: polygon(0 0, 100% 0, 100% calc(100% - 25px), calc(100% - 25px) 100%, 0 100%);
	}
	section::after {
		content: '';
		position: absolute;
		width: 34%;
		height: 29px;
		top: -14px;
		left: 33%;
		background: repeating-linear-gradient(95deg, #fff8 0 1px, transparent 1px 4px), #dec8a0c9;
		opacity: 0.82;
		transform: rotate(3deg);
		clip-path: polygon(
			0 0,
			100% 0,
			98% 17%,
			100% 28%,
			98% 50%,
			100% 65%,
			98% 83%,
			100% 100%,
			0 100%,
			2% 80%,
			0 62%,
			2% 44%,
			0 27%,
			2% 13%
		);
	}
	h3,
	button {
		display: flex;
		gap: 8px;
		align-items: center;
		font: 600 0.9rem/1.35 var(--font-ui);
	}
	.greeting,
	.thanks,
	textarea,
	input {
		display: block;
		color: #1b3960;
		font:
			500 1.52rem/32px 'Caveat',
			cursive;
	}
	.greeting {
		margin-top: 14px;
		font-size: 1.8rem;
	}
	.thanks {
		margin: 44px 0;
		font-size: 1.95rem;
		line-height: 1.35;
	}
	input,
	textarea {
		width: 100%;
		border-radius: 0;
		padding: 0;
		background: transparent;
	}
	textarea {
		resize: vertical;
		min-height: 96px;
		margin: 4px 0 18px;
		background: repeating-linear-gradient(transparent 0 31px, #6a641e70 31px 32px) local;
	}
	textarea::placeholder {
		color: #585639;
		opacity: 1;
	}
	.signature {
		display: grid;
		grid-template-columns: 2fr 3fr;
		gap: 16px;
		font-size: 0.8rem;
	}
	label {
		min-width: 0;
	}
	input {
		min-height: 40px;
		border-bottom: 1px solid #80733f;
		font-size: 1.34rem;
	}
	input[type='email'] {
		font: 400 1rem/1.5 var(--font-ui);
	}
	p {
		margin-top: 15px;
	}
	[role='alert'] {
		color: #872512;
	}
	button {
		margin-top: 16px;
		border-radius: 5px;
		background: #284b40;
		color: white;
		padding: 10px 16px;
		min-height: 44px;
		cursor: pointer;
	}
	button:hover {
		background: #1a382e;
	}
	button:disabled {
		cursor: wait;
	}
	@container (max-width: 240px) {
		.signature {
			grid-template-columns: 1fr;
			gap: 10px;
		}
	}
</style>
