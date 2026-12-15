import { ButtonComponent, Modal, type App } from 'obsidian';
import type { ExclusionRule } from './types';

export class ExclusionEditModal extends Modal {
	constructor(
		app: App,
		private readonly rule?: ExclusionRule,
	) {
		super(app);
	}

	onOpen(): void {
		this.setTitle(this.rule ? 'Edit excluded name pattern' : 'Add excluded name pattern');
		const label = this.contentEl.createEl('label', { cls: 'name-guard-pattern-field' });
		label.createSpan({ text: 'Pattern' });
		label.createEl('input', { type: 'text' }).value = this.rule?.pattern ?? '';

		const help = this.contentEl.createDiv({ cls: 'setting-item-description' });
		help.appendText(
			'Use * to match zero or more characters. Matching ignores case and the file extension.',
		);
		help.createDiv({ text: 'Examples: index, Untitled*, *-draft' });

		const actions = this.contentEl.createDiv({ cls: 'modal-button-container' });
		new ButtonComponent(actions).setButtonText('Cancel').onClick(() => this.close());
		new ButtonComponent(actions).setButtonText('Save').setCta().setDisabled(true);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
