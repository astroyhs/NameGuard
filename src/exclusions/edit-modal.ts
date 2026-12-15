import { Modal, Setting, type App } from 'obsidian';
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
		new Setting(this.contentEl).setName('Pattern').addText((input) => {
			input.inputEl.setAttribute('aria-label', 'Pattern');
			input.setValue(this.rule?.pattern ?? '');
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
