import { expect, test, vi } from 'vitest';
import { NameGuardSettingTab } from '../src/settings';
import { loadNameGuardSettings } from '../src/settings-data';

const openEditor = vi.hoisted(() => vi.fn());

vi.mock('obsidian', () => ({
	PluginSettingTab: class {
		update() {}
	},
	requireApiVersion: () => true,
}));

vi.mock('../src/exclusions/edit-modal', () => ({
	ExclusionEditModal: class {
		constructor(_app, save, rule) {
			this.open = () => openEditor(save, rule);
		}
	},
}));

test('unsupported rows are read-only and edits preserve extra fields across saves', async () => {
	const future = { type: 'regex', pattern: '^Daily', flags: 'i', options: { version: 2 } };
	const wildcard = { type: 'wildcard', pattern: 'index', enabled: false };
	const plugin = {
		settings: loadNameGuardSettings({ exclusions: [future, wildcard] }),
		saveSettings: vi.fn(async (settings) => JSON.stringify(settings)),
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
