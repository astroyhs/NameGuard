import { expect, test, vi } from 'vitest';
import { ExclusionEditModal } from '../src/exclusions/edit-modal';

const ui = vi.hoisted(() => ({
	draft: { value: '', readOnly: false, focus: vi.fn() },
	buttons: new Map(),
	events: new Map(),
	close: vi.fn(),
}));

vi.mock('obsidian', () => ({
	Modal: class {
		contentEl = {
			createEl: () => ({ createSpan: vi.fn(), createEl: () => ui.draft }),
			createDiv: () => ({ appendText: vi.fn(), createDiv: vi.fn() }),
		};
		setTitle() {}
		close() {
			ui.close();
		}
	},
	Component: class {
		load() {}
		registerDomEvent(_element: unknown, event: string, handler: () => void) {
			ui.events.set(event, handler);
		}
	},
	ButtonComponent: class {
		setButtonText(text: string) {
			ui.buttons.set(text, this);
			return this;
		}
		setCta() {
			return this;
		}
		setDisabled(disabled: boolean) {
			this.disabled = disabled;
		}
		onClick(handler: () => void) {
			this.click = handler;
			return this;
		}
	},
}));

test('the editor keeps the exact draft on failure and closes only after a successful retry', async () => {
	const save = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
	const modal = new ExclusionEditModal({}, save);
	modal.onOpen();
	const submit = ui.buttons.get('Save');
	const cancel = ui.buttons.get('Cancel');
	ui.draft.value = '  Draft*  ';
	ui.events.get('input')();
	expect(submit.disabled).toBe(false);
	const pending = submit.click();
	expect(submit.disabled).toBe(true);
	expect(cancel.disabled).toBe(true);
	expect(ui.draft.readOnly).toBe(true);
	submit.click();
	modal.close();
	expect(ui.close).not.toHaveBeenCalled();
	await pending;
	expect(save).toHaveBeenCalledTimes(1);
	expect(ui.close).not.toHaveBeenCalled();
	expect(ui.draft.value).toBe('  Draft*  ');
	expect(ui.draft.readOnly).toBe(false);
	expect(cancel.disabled).toBe(false);
	expect(submit.disabled).toBe(false);
	await submit.click();
	expect(save).toHaveBeenLastCalledWith({ type: 'wildcard', pattern: 'Draft*' });
	expect(ui.close).toHaveBeenCalledTimes(1);
});
