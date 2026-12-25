import { expect, test, vi } from 'vitest';
import { NameGuardSettingTab } from '../src/settings';
import { loadNameGuardSettings } from '../src/settings-data';

const openEditor = vi.hoisted(() => vi.fn());
const notice = vi.hoisted(() => vi.fn());

vi.mock('obsidian', () => ({
	Notice: notice,
	PluginSettingTab: class {
		update() {}
	},
	requireApiVersion: () => true,
}));

vi.mock('../src/exclusions/edit-modal', () => ({
	ExclusionEditModal: class {
		constructor(_app, save, _getRules, rule) {
			this.open = () => openEditor(save, rule);
		}
	},
}));

function setupList() {
	openEditor.mockClear();
	notice.mockClear();
	const future = { type: 'regex', pattern: '^Daily', flags: 'i', options: { version: 2 } };
	const wildcard = { type: 'wildcard', pattern: 'index', enabled: false };
	const plugin = {
		settings: loadNameGuardSettings({ exclusions: [future, wildcard] }),
		saveData: vi.fn(async (settings) => JSON.stringify(settings)),
		saveSettings: vi.fn((settings) => {
			plugin.settings.exclusions = settings.exclusions;
			return plugin.saveData(settings);
		}),
	};
	const tab = new NameGuardSettingTab({}, plugin);
	const render = (pattern) => {
		const list = tab.getSettingDefinitions().find((item) => item.type === 'list');
		const item = list.items.find((entry) => entry.name === pattern);
		const actions = [];
		const row = {
			nameEl: { addClass: vi.fn() },
			setDesc: vi.fn(),
			addExtraButton(configure) {
				configure({
					extraSettingsEl: { setAttrs: vi.fn() },
					setIcon() {
						return this;
					},
					setTooltip() {
						return this;
					},
					onClick(callback) {
						actions.push(callback);
					},
				});
			},
		};
		item.render(row);
		return { actions, description: row.setDesc.mock.calls[0]?.[0] };
	};

	return { render, future, wildcard, plugin, tab };
}

test('reusing the same add button appends both patterns and preserves them after reload', async () => {
	const { tab, plugin } = setupList();
	plugin.settings = loadNameGuardSettings();
	const list = () => tab.getSettingDefinitions().find((item) => item.type === 'list');
	const button = {
		setIcon: vi.fn().mockReturnThis(),
		setTooltip: vi.fn().mockReturnThis(),
		onClick: vi.fn(),
	};
	// Obsidian can keep the header button when it redraws the rows.
	list().extraButtons[0](button);
	const [click] = button.onClick.mock.calls[0];
	const patterns = ['first*', 'second*'];
	for (const pattern of patterns) {
		click();
		const [save] = openEditor.mock.lastCall;
		await save({ type: 'wildcard', pattern });
	}
	const json = await plugin.saveSettings.mock.results.at(-1).value;
	plugin.settings = loadNameGuardSettings(JSON.parse(json));
	expect(plugin.settings.exclusions.map((rule) => rule.pattern)).toEqual(patterns);
	expect(
		list()
			.items.filter((item) => item.render)
			.map((item) => item.name),
	).toEqual(patterns);
});

test('unsupported rows are read-only and edits preserve extra fields across saves', async () => {
	const { render, future, wildcard, plugin } = setupList();
	const unsupported = render(future.pattern);
	expect(unsupported.description).toMatch(/regex.*read only/i);
	expect(unsupported.actions).toHaveLength(0);
	render('index').actions[0]();
	const [save, original] = openEditor.mock.calls[0];
	expect(original).toEqual(wildcard);
	await save({ type: 'wildcard', pattern: 'edited' });
	const reload = async () => {
		const json = await plugin.saveSettings.mock.results.at(-1).value;
		plugin.settings = loadNameGuardSettings(JSON.parse(json));
		return plugin.settings.exclusions;
	};
	expect(await reload()).toEqual([future, { ...wildcard, pattern: 'edited' }]);
	render('edited').actions[1]();
	expect(await reload()).toEqual([future]);
});

test('an edit refreshes the list immediately and stays visible after a write failure', async () => {
	const { render, plugin, tab } = setupList();
	const update = vi.spyOn(tab, 'update');
	const pending = Promise.withResolvers<void>();
	plugin.saveData.mockReturnValueOnce(pending.promise);
	render('index').actions[0]();
	const [save] = openEditor.mock.calls[0];
	const draft = { type: 'wildcard', pattern: 'edited' };
	const first = save(draft);
	expect(update).toHaveBeenCalledOnce();
	expect(plugin.saveSettings).toHaveBeenCalledTimes(1);
	expect(plugin.settings.exclusions[1].pattern).toBe('edited');
	pending.reject(new Error('write failed'));
	expect(await first).toBe(true);
	expect(update).toHaveBeenCalledOnce();
	expect(notice).toHaveBeenCalledWith(expect.stringMatching(/could not save/i));
	expect(render('edited').actions).toHaveLength(2);
});

test('double deletion submits once and the row stays removed after a write failure', async () => {
	const { render, plugin, tab, future } = setupList();
	const update = vi.spyOn(tab, 'update');
	plugin.saveData.mockRejectedValueOnce(new Error('write failed'));
	const remove = render('index').actions[1];
	remove();
	remove();
	await vi.waitFor(() =>
		expect(notice).toHaveBeenCalledWith(expect.stringMatching(/may be lost after restart/i)),
	);
	expect(plugin.saveSettings).toHaveBeenCalledTimes(1);
	expect(update).toHaveBeenCalledOnce();
	expect(plugin.settings.exclusions).toEqual([future]);
	const list = tab.getSettingDefinitions().find((item) => item.type === 'list');
	expect(list.items.map((item) => item.name)).not.toContain('index');
});
