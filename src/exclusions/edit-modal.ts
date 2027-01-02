import { ButtonComponent, Component, Modal, type App } from 'obsidian';
import type { ExclusionRule, StoredExclusionRule } from './types';
import { validatePattern } from './validation';

let nextErrorId = 0;

export class ExclusionEditModal extends Modal {
	private readonly events = new Component();
	private saving = false;

	constructor(
		app: App,
		private readonly onSave: (rule: ExclusionRule) => Promise<boolean>,
		private readonly getRules: () => readonly StoredExclusionRule[],
		private readonly rule?: ExclusionRule,
	) {
		super(app);
	}

	onOpen(): void {
		this.events.load();
		this.setTitle(this.rule ? 'Edit excluded name pattern' : 'Add excluded name pattern');
		const form = this.contentEl.createEl('form');
		const label = form.createEl('label', { cls: 'name-guard-pattern-field' });
		label.createSpan({ text: 'Pattern' });
		// Keep the draft in the input until Save. Closing discards it with the modal content.
		const draft = label.createEl('input', { type: 'text' });
		draft.value = this.rule?.pattern ?? '';
		const validate = () => validatePattern(draft.value, this.getRules(), this.rule);
		const error = form.createDiv({
			cls: 'name-guard-pattern-error',
			attr: { id: `name-guard-pattern-error-${++nextErrorId}`, 'aria-live': 'polite' },
		});
		draft.setAttribute('aria-describedby', error.id);

		const help = form.createDiv({ cls: 'setting-item-description' });
		help.appendText(
			'Use * to match zero or more characters. Matching ignores case and the file extension.',
		);
		help.createDiv({ text: 'Examples: index, Untitled*, *-draft' });

		const actions = form.createDiv({ cls: 'modal-button-container' });
		const cancel = new ButtonComponent(actions).setButtonText('Cancel').onClick(() => this.close());
		cancel.buttonEl.type = 'button';
		const save = new ButtonComponent(actions).setButtonText('Save').setCta();
		save.buttonEl.type = 'submit';

		const saveDraft = async () => {
			const result = updateControls();
			if (this.saving || 'error' in result) return;
			this.saving = true;
			updateControls();
			let saved = false;
			try {
				saved = await this.onSave({ type: 'wildcard', pattern: result.pattern });
			} finally {
				this.saving = false;
				if (!saved) {
					updateControls();
					draft.focus();
				}
			}
			if (saved) this.close();
		};
		const updateControls = () => {
			draft.readOnly = this.saving;
			cancel.setDisabled(this.saving);
			const result = validate();
			let message = '';
			if (result.error === 'matches-all') {
				message = 'This pattern matches all names and would disable duplicate protection.';
			} else if (result.error === 'duplicate') {
				message = 'This pattern already exists.';
			}
			if (error.textContent !== message) error.textContent = message;
			draft.setAttribute('aria-invalid', String(Boolean(message)));
			save.setDisabled(this.saving || 'error' in result);
			return result;
		};
		updateControls();
		this.events.registerDomEvent(draft, 'input', updateControls);
		this.events.registerDomEvent(form, 'submit', (event) => {
			event.preventDefault();
			void saveDraft();
		});

		draft.focus();
	}

	// Escape, the close button and the backdrop must not discard a pending draft.
	close(): void {
		if (!this.saving) super.close();
	}

	onClose(): void {
		this.events.unload();
		this.contentEl.empty();
	}
}
