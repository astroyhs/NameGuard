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
		saveSettings: vi.fn(async (settings) => {
			plugin.settings.exclusions = settings.exclusions;
			return JSON.stringify(settings);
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

test('a pending edit rejects duplicate saves and a failed edit can be retried', async () => {
	const { render, plugin } = setupList();
	const original = structuredClone(plugin.settings);
	const pending = Promise.withResolvers<void>();
	plugin.saveSettings.mockReturnValueOnce(pending.promise);
	render('index').actions[0]();
	const [save] = openEditor.mock.calls[0];
	const draft = { type: 'wildcard', pattern: 'edited' };
	const first = save(draft);
	expect(await save(draft)).toBe(false);
	expect(plugin.saveSettings).toHaveBeenCalledTimes(1);
	expect(plugin.settings).toEqual(original);
	pending.reject(new Error('write failed'));
	expect(await first).toBe(false);
	expect(plugin.settings).toEqual(original);
	expect(notice).toHaveBeenCalledWith(expect.stringMatching(/could not save/i));
	expect(await save(draft)).toBe(true);
	expect(plugin.settings.exclusions[1].pattern).toBe('edited');
});

test('double deletion submits once and a failed deletion leaves the row available', async () => {
	const { render, plugin } = setupList();
	const original = structuredClone(plugin.settings);
	plugin.saveSettings.mockRejectedValueOnce(new Error('write failed'));
	const remove = render('index').actions[1];
	remove();
	remove();
	await vi.waitFor(() =>
		expect(notice).toHaveBeenCalledWith(expect.stringMatching(/could not delete/i)),
	);
	expect(plugin.saveSettings).toHaveBeenCalledTimes(1);
	expect(plugin.settings).toEqual(original);
	expect(render('index').actions).toHaveLength(2);
});
