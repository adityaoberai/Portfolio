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

<details>
	<summary>{sent ? 'A note for Aditya' : 'A blank page'} <span aria-hidden="true">✎</span></summary>
	{#if sent}
		<p role="status">Your note is tucked away. Thanks for writing!</p>
	{:else}
		<form method="post" onsubmit={send} autocomplete="off">
			<label
				>Leave me a private note
				<textarea
					bind:value={message}
					required
					maxlength="2000"
					rows="4"
					readonly={sending}
					placeholder="Dear Aditya,"
				></textarea>
			</label>
			<p>Only I can read it. Leave an email if you’d like a reply.</p>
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
			{#if error}<p role="alert">{error}</p>{/if}
			<button disabled={sending}>{sending ? 'Sending…' : 'Send private note'}</button>
		</form>
	{/if}
</details>

<style>
	details {
		margin-top: 12px;
		border-top: 1px dashed #819d90;
		color: #234639;
	}
	summary {
		cursor: pointer;
		min-height: 44px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 1.1rem;
		font-style: italic;
	}
	summary span {
		font-size: 1.45rem;
	}
	form {
		display: grid;
		gap: 12px;
		font: 500 0.9rem/1.35 var(--font-ui);
	}
	p {
		font: 400 0.9rem/1.5 var(--font-ui);
		background: #fffdf5;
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
	button:disabled {
		opacity: 0.65;
		cursor: wait;
	}
</style>
