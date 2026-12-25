import { mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, onTestFinished, test, vi } from 'vitest';
import type { App, PluginManifest } from 'obsidian';
import NameGuardPlugin from '../src/main';
import { NameGuardSettingTab } from '../src/settings';

vi.mock('obsidian', () => ({
	Plugin: class {
		app = { workspace: { onLayoutReady: (ready: () => void) => ready() } };
		addCommand() {}
		addSettingTab() {}
	},
	PluginSettingTab: class {
		update() {}

		constructor(
			_app: App,
			readonly plugin: NameGuardPlugin,
		) {}

		setControlValue(key: 'markdownOnly', value: boolean) {
			this.plugin.settings[key] = value;
			return this.plugin.saveData(this.plugin.settings);
		}
	},
	requireApiVersion: () => true,
	Modal: class {},
}));
vi.mock('../src/name-guard', () => ({ installNameGuard: vi.fn() }));
vi.mock('../src/changelog', () => ({ isVersionNewerThanOther: vi.fn() }));

// Persist settings across plugin instances using a temporary data.json.
async function createVaultSettings(initial: object) {
	const dir = await mkdtemp(join(tmpdir(), 'name-guard-settings-'));
	const file = join(dir, 'data.json');
	await writeFile(file, JSON.stringify(initial));
	onTestFinished(async () => {
		await unlink(file);
		await rmdir(dir);
	});
	const read = async () => JSON.parse(await readFile(file, 'utf8'));
	const start = async () => {
		const plugin = new NameGuardPlugin({} as App, {} as PluginManifest);
		plugin.loadData = read;
		plugin.saveData = (data) => writeFile(file, JSON.stringify(data));
		await plugin.onload();
		return plugin;
	};
	return { start, read };
}

const legacy = { markdownOnly: false, showReleaseNotes: false, previousRelease: '0.0.5' };

test('deleting two rows while the first save is pending leaves only C after restart', async () => {
	const exclusions = ['A', 'B', 'C'].map((pattern) => ({ type: 'wildcard', pattern }));
	const { start } = await createVaultSettings({ ...legacy, exclusions });
	const plugin = await start();
	const tab = new NameGuardSettingTab(plugin.app, plugin);
	const getRows = () => tab.getSettingDefinitions().find((item) => item.type === 'list')!.items;
	let rows = getRows();
	vi.spyOn(tab, 'update').mockImplementation(() => {
		rows = getRows();
	});
	const clickDelete = (pattern: string) => {
		const row = rows.find((item) => item.name === pattern)!;
		const actions = new Map<string, () => void>();
		row.render!({
			nameEl: { addClass: vi.fn() },
			addExtraButton(configure) {
				let icon: string;
				configure({
					extraSettingsEl: { setAttrs: vi.fn() },
					setIcon(value: string) {
						icon = value;
						return this;
					},
					setTooltip: vi.fn().mockReturnThis(),
					onClick: (click: () => void) => actions.set(icon, click),
				});
			},
		});
		actions.get('trash-2')!();
	};

	const write = plugin.saveData;
	const written = Promise.withResolvers<void>();
	const release = Promise.withResolvers<void>();
	const saves = vi.spyOn(plugin, 'saveData').mockImplementationOnce(async (data) => {
		await write(data);
		written.resolve();
		await release.promise;
	});
	const expectOnlyC = (instance: NameGuardPlugin) => {
		expect(instance.settings.exclusions).toEqual([exclusions[2]]);
		expect(instance.isExcluded('A')).toBe(false);
		expect(instance.isExcluded('B')).toBe(false);
		expect(instance.isExcluded('C')).toBe(true);
	};
	clickDelete('A');
	await written.promise;
	try {
		clickDelete('B');
		expect(rows.filter((row) => row.render).map((row) => row.name)).toEqual(['C']);
		expectOnlyC(plugin);
	} finally {
		release.resolve();
		await Promise.all(saves.mock.results.map(({ value }) => value));
	}
	plugin.onunload();

	expectOnlyC(await start());
});

test('deleting a rule and immediately toggling Markdown notes only both survive restart', async () => {
	const { start } = await createVaultSettings({
		...legacy,
		exclusions: [{ type: 'wildcard', pattern: 'Untitled*' }],
	});
	const plugin = await start();
	const tab = new NameGuardSettingTab(plugin.app, plugin);
	const write = plugin.saveData;
	const writtenToDisk = Promise.withResolvers<void>();
	const allowSaveToComplete = Promise.withResolvers<void>();
	vi.spyOn(plugin, 'saveData').mockImplementationOnce(async (data) => {
		await write(data);
		writtenToDisk.resolve();
		await allowSaveToComplete.promise;
	});
	const deletion = plugin.saveSettings({ exclusions: [] });
	await writtenToDisk.promise;
	// The deletion is on disk, but the first saveData() call is still pending.
	const toggle = tab.setControlValue('markdownOnly', true);
	allowSaveToComplete.resolve();
	await Promise.all([deletion, toggle]);
	plugin.onunload();

	const restarted = await start();
	expect(restarted.settings).toEqual({ ...legacy, markdownOnly: true, exclusions: [] });
	expect(restarted.isExcluded('Untitled 1')).toBe(false);
});

test('exclusions and the matcher update immediately and stay active after a failed write', async () => {
	const { start } = await createVaultSettings({
		...legacy,
		exclusions: [{ type: 'wildcard', pattern: 'old*' }],
	});
	const plugin = await start();
	const next = { exclusions: [{ type: 'wildcard', pattern: 'new*' }] };
	const pending = Promise.withResolvers<void>();
	vi.spyOn(plugin, 'saveData').mockReturnValueOnce(pending.promise);
	const expectNewRuleActive = () => {
		expect(plugin.settings.exclusions).toEqual([{ type: 'wildcard', pattern: 'new*' }]);
		expect(plugin.isExcluded('old note')).toBe(false);
		expect(plugin.isExcluded('NEW note')).toBe(true);
	};

	const saving = plugin.saveSettings(next);
	expectNewRuleActive();

	pending.reject(new Error('write failed'));
	await expect(saving).rejects.toThrow('write failed');
	expectNewRuleActive();

	await plugin.saveSettings({ exclusions: [] });
	expect(plugin.settings.exclusions).toEqual([]);
	expect(plugin.isExcluded('NEW note')).toBe(false);
});

test('legacy settings retain both additions across plugin restarts', async () => {
	const { start, read } = await createVaultSettings(legacy);
	const plugin = await start();
	expect(plugin.settings).toEqual({ ...legacy, exclusions: [] });
	expect(await read()).toEqual(legacy);

	const exclusions = [
		{ type: 'wildcard', pattern: 'index' },
		{ type: 'wildcard', pattern: '議事録*' },
	];
	await plugin.saveSettings({ exclusions });
	plugin.onunload();
	const restarted = await start();
	expect(restarted.settings).toEqual({ ...legacy, exclusions });
	expect(restarted.isExcluded('議事録 1')).toBe(true);
	restarted.settings.markdownOnly = true;
	await restarted.saveSettings();
	restarted.onunload();
	expect((await start()).settings).toEqual({ ...legacy, markdownOnly: true, exclusions });
});

test('unknown rules and nested fields survive edits, deletion and a second restart', async () => {
	const unknown = {
		type: 'regex',
		pattern: '^Daily-\\d+$',
		flags: 'i',
		options: { tags: ['a', 'b'] },
	};
	const known = { type: 'wildcard', pattern: 'index', enabled: false };
	const { start, read } = await createVaultSettings({ ...legacy, exclusions: [unknown, known] });
	const plugin = await start();
	const [first, second] = plugin.settings.exclusions;
	await plugin.saveSettings({
		exclusions: [first, { ...second, pattern: 'updated*' }],
	});
	plugin.onunload();
	const restarted = await start();
	expect(restarted.settings.exclusions).toEqual([unknown, { ...known, pattern: 'updated*' }]);
	restarted.settings.exclusions.pop();
	await restarted.saveSettings();
	restarted.onunload();
	const expected = { ...legacy, exclusions: [unknown] };
	expect(await read()).toEqual(expected);
	expect((await start()).settings).toEqual(expected);
});
