<script lang="ts">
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

<section aria-labelledby="note-title" data-row="note" tabindex="-1">
	<h3 id="note-title">
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			width="21"
			height="21"
			fill="none"
			stroke="currentColor"
			stroke-width="1.7"
			stroke-linejoin="round"><path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></svg
		>
		Leave me a private note
	</h3>
	{#if sent}
		<p role="status">Your note is tucked away. Thanks for writing!</p>
	{:else}
		<p id="note-privacy">Only I can read it. Leave an email if you’d like a reply.</p>
		<form method="post" onsubmit={send} autocomplete="off">
			<textarea
				aria-labelledby="note-title"
				aria-describedby="note-privacy"
				bind:value={message}
				required
				maxlength="2000"
				rows="3"
				readonly={sending}
				placeholder="Dear Aditya,"
			></textarea>
			<div class="contact">
				<label
					>Name (optional)<input
						type="text"
						bind:value={name}
						maxlength="100"
						readonly={sending}
					/></label
				>
				<label
					>Email (optional)<input
						type="email"
						bind:value={email}
						maxlength="254"
						readonly={sending}
						pattern="[^\s@]+@[^\s@]+\.[^\s@]+"
					/></label
				>
			</div>
			{#if error}<p role="alert">{error}</p>{/if}
			<button disabled={sending}>{sending ? 'Sending…' : 'Send private note'}</button>
		</form>
	{/if}
</section>

<style>
	section {
		margin-top: 26px;
		border: 1px solid #bcccb9;
		background: #ecf1e6;
		border-radius: 10px;
		padding: 18px clamp(14px, 5cqi, 22px);
		color: var(--color-accent);
	}
	h3 {
		display: flex;
		gap: 8px;
		align-items: center;
		font: 600 1.42rem/1.2 var(--font-serif);
		letter-spacing: -0.015em;
	}
	svg {
		flex-shrink: 0;
	}
	form,
	.contact {
		display: grid;
		gap: 12px;
		font: 500 0.875rem/1.4 var(--font-ui);
	}
	.contact {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr));
	}
	label {
		min-width: 0;
	}
	p {
		font: 400 0.9rem/1.5 var(--font-ui);
		margin-top: 6px;
		color: var(--color-ink-soft);
	}
	form {
		margin-top: 12px;
	}
	[role='alert'] {
		color: #892e22;
	}
	input,
	textarea {
		width: 100%;
		display: block;
		border: 1px solid #788c7f;
		border-radius: 5px;
		padding: 8px 10px;
		margin-top: 4px;
		min-height: 44px;
		font: 400 1rem/1.5 var(--font-ui);
		background: #fffdf5;
		color: #1b312e;
	}
	textarea {
		resize: vertical;
		margin-top: 0;
		font: 1.16rem/28px var(--font-serif, serif);
		background: repeating-linear-gradient(#fffef9 0 27px, #d6e3dc 27px 28px) 0 8px;
	}
	button {
		justify-self: start;
		border-radius: 6px;
		background: #284b40;
		color: white;
		padding: 10px 16px;
		min-height: 44px;
		cursor: pointer;
	}
	button:hover {
		background: var(--color-accent-hover);
	}
	button:disabled {
		opacity: 0.65;
		cursor: wait;
	}
</style>
