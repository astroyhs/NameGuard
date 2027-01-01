import { expect, test, vi } from 'vitest';
import { ExclusionEditModal } from '../src/exclusions/edit-modal';
import { NameGuardSettingTab } from '../src/settings';

const ui = vi.hoisted(() => ({
	draft: { value: '', readOnly: false, focus: vi.fn(), setAttribute: vi.fn() },
	error: { textContent: '', id: 'error' },
	buttons: new Map(),
	events: new Map(),
	close: vi.fn(),
}));

vi.mock('obsidian', () => ({
	Notice: vi.fn(),
	PluginSettingTab: class {
		update() {}
	},
	requireApiVersion: () => true,
	Modal: class {
		open() {
			this.onOpen();
		}
		contentEl = {
			createEl: (tag: string) => {
				expect(tag).toBe('form');
				return this.form;
			},
		};
		form = {
			createEl: () => ({ createSpan: vi.fn(), createEl: () => ui.draft }),
			createDiv: ({ cls }) =>
				cls === 'name-guard-pattern-error' ? ui.error : { appendText: vi.fn(), createDiv: vi.fn() },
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
		buttonEl = { type: 'button' };
		click() {
			if (this.buttonEl.type === 'submit' && !this.disabled) {
				ui.events.get('submit')(new Event('submit', { cancelable: true }));
			}
		}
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

async function waitForClose() {
	await vi.waitFor(() => expect(ui.close).toHaveBeenCalledOnce());
}

test('submitting the form saves the pattern without navigating', async () => {
	ui.close.mockClear();
	const save = vi.fn().mockResolvedValue(true);
	new ExclusionEditModal({}, save, () => []).onOpen();
	expect(ui.buttons.get('Save').buttonEl.type).toBe('submit');
	ui.draft.value = 'Draft*';
	ui.events.get('input')();
	const event = new Event('submit', { cancelable: true });
	ui.events.get('submit')(event);
	expect(event.defaultPrevented).toBe(true);
	await waitForClose();
	expect(save).toHaveBeenCalledOnce();
});

test('Cancel closes the editor without saving a valid draft', () => {
	ui.close.mockClear();
	const save = vi.fn();
	new ExclusionEditModal({}, save, () => []).onOpen();
	ui.draft.value = 'Draft*';
	ui.events.get('input')();
	expect(ui.buttons.get('Save').disabled).toBe(false);

	const cancel = ui.buttons.get('Cancel');
	expect(cancel.buttonEl.type).toBe('button');
	cancel.click();
	expect(ui.close).toHaveBeenCalledOnce();
	expect(save).not.toHaveBeenCalled();
});

test('a failed write closes the editor and reopening it rejects the same pattern', async () => {
	ui.close.mockClear();
	const plugin = {
		settings: { exclusions: [] },
		saveSettings: vi.fn(async ({ exclusions }) => {
			plugin.settings.exclusions = exclusions;
			throw new Error('write failed');
		}),
	};
	const tab = new NameGuardSettingTab({}, plugin);
	const list = tab.getSettingDefinitions().find((item) => item.type === 'list');
	const button = {
		setIcon: vi.fn().mockReturnThis(),
		setTooltip: vi.fn().mockReturnThis(),
		onClick: vi.fn(),
	};
	list.extraButtons[0](button);
	const [add] = button.onClick.mock.calls[0];
	add();
	ui.draft.value = 'Untitled*';
	ui.events.get('input')();
	ui.buttons.get('Save').click();
	await waitForClose();

	add();
	ui.draft.value = 'Untitled**';
	ui.events.get('input')();
	expect(ui.buttons.get('Save').disabled).toBe(true);
	ui.buttons.get('Save').click();
	expect(plugin.saveSettings).toHaveBeenCalledOnce();
	expect(plugin.settings.exclusions).toEqual([{ type: 'wildcard', pattern: 'Untitled*' }]);
});

test('the editor keeps the exact draft when submission is declined', async () => {
	ui.close.mockClear();
	const pending = Promise.withResolvers<boolean>();
	const save = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValueOnce(true);
	const modal = new ExclusionEditModal({}, save, () => []);
	modal.onOpen();
	const submit = ui.buttons.get('Save');
	const cancel = ui.buttons.get('Cancel');
	ui.draft.value = '  Draft*  ';
	ui.events.get('input')();
	expect(submit.disabled).toBe(false);
	submit.click();
	expect(submit.disabled).toBe(true);
	expect(cancel.disabled).toBe(true);
	expect(ui.draft.readOnly).toBe(true);
	ui.events.get('submit')(new Event('submit', { cancelable: true }));
	modal.close();
	expect(ui.close).not.toHaveBeenCalled();
	pending.resolve(false);
	await vi.waitFor(() => expect(ui.draft.readOnly).toBe(false));
	expect(save).toHaveBeenCalledTimes(1);
	expect(ui.close).not.toHaveBeenCalled();
	expect(ui.draft.value).toBe('  Draft*  ');
	expect(cancel.disabled).toBe(false);
	expect(submit.disabled).toBe(false);
	submit.click();
	await waitForClose();
	expect(save).toHaveBeenLastCalledWith({ type: 'wildcard', pattern: 'Draft*' });
});

test('inline errors clear after correction and only the corrected pattern is saved', async () => {
	ui.close.mockClear();
	const rules = [{ type: 'wildcard', pattern: 'index' }];
	const save = vi.fn().mockResolvedValue(true);
	new ExclusionEditModal({}, save, () => rules).onOpen();
	const submit = ui.buttons.get('Save');
	expect(ui.draft.setAttribute).toHaveBeenCalledWith('aria-describedby', ui.error.id);
	for (const [value, message, disabled] of [
		[' ** ', 'This pattern matches all names and would disable duplicate protection.', true],
		['*-draft', '', false],
		[' INDEX ', 'This pattern already exists.', true],
		[' ', '', true],
		[' index* ', '', false],
	] as const) {
		ui.draft.value = value;
		ui.events.get('input')();
		expect(ui.error.textContent).toBe(message);
		expect(submit.disabled).toBe(disabled);
		if (disabled) submit.click();
		expect(ui.draft.setAttribute).toHaveBeenLastCalledWith(
			'aria-invalid',
			String(Boolean(message)),
		);
	}
	submit.click();
	await waitForClose();
	expect(save).toHaveBeenCalledTimes(1);
	expect(save).toHaveBeenCalledWith({ type: 'wildcard', pattern: 'index*' });
});

test.each([
	['Untitled*', 'Untitled**'],
	['A**B***C', ' a*b*c '],
])('rejects a duplicate of %s with equivalent wildcard runs', (stored, input) => {
	const save = vi.fn();
	new ExclusionEditModal({}, save, () => [{ type: 'wildcard', pattern: stored }]).onOpen();
	ui.draft.value = input;
	ui.events.get('input')();
	const submit = ui.buttons.get('Save');
	expect(submit.disabled).toBe(true);
	expect(ui.error.textContent).toBe('This pattern already exists.');
	submit.click();
	expect(save).not.toHaveBeenCalled();
});

test.each([
	[undefined, 'Untitled**', 'Untitled*'],
	['Old**', ' **Draft**A B*** ', '*Draft*A B*'],
])('normalizes %s on save without rewriting the draft %s', async (original, input, expected) => {
	ui.close.mockClear();
	const current = original ? { type: 'wildcard' as const, pattern: original } : undefined;
	const save = vi.fn().mockResolvedValue(true);
	new ExclusionEditModal({}, save, () => (current ? [current] : []), current).onOpen();
	const submit = ui.buttons.get('Save');
	expect(submit.disabled).toBe(true);
	ui.draft.value = input;
	ui.events.get('input')();
	expect(ui.draft.value).toBe(input);
	submit.click();
	await waitForClose();
	expect(save).toHaveBeenCalledWith({ type: 'wildcard', pattern: expected });
	expect(current?.pattern).toBe(original);
});

test('Save validates additions on input and rechecks the latest rules on submit', () => {
	const rules = [{ type: 'wildcard', pattern: ' Index ' }];
	const save = vi.fn();
	new ExclusionEditModal({}, save, () => rules).onOpen();
	const submit = ui.buttons.get('Save');
	expect(submit.disabled).toBe(true);
	for (const value of ['   ', '*', ' ** ', ' INDEX ']) {
		ui.draft.value = value;
		ui.events.get('input')();
		expect(submit.disabled).toBe(true);
		submit.click();
	}
	ui.draft.value = ' * * ';
	ui.events.get('input')();
	expect(submit.disabled).toBe(false);
	rules.push({ type: 'wildcard', pattern: '* *' });
	submit.click();
	expect(submit.disabled).toBe(true);
	expect(save).not.toHaveBeenCalled();
});

test('editing skips only the current wildcard and preserves case and internal spaces', async () => {
	ui.close.mockClear();
	const current = { type: 'wildcard', pattern: 'index' };
	const rules = [
		current,
		{ type: 'wildcard', pattern: 'README' },
		{ type: 'regex', pattern: 'A B' },
	];
	const save = vi.fn().mockResolvedValue(true);
	new ExclusionEditModal({}, save, () => rules, current).onOpen();
	const submit = ui.buttons.get('Save');
	expect(submit.disabled).toBe(true);
	for (const [value, disabled] of [
		[' index ', true],
		['INDEX', false],
		['readme', true],
		[' A B ', false],
	]) {
		ui.draft.value = value;
		ui.events.get('input')();
		expect(submit.disabled).toBe(disabled);
	}
	submit.click();
	await waitForClose();
	expect(save).toHaveBeenCalledWith({ type: 'wildcard', pattern: 'A B' });
});
