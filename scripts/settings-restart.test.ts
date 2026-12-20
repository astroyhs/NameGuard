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
		constructor(
			_app: App,
			readonly plugin: NameGuardPlugin,
		) {}

		setControlValue(key: 'markdownOnly', value: boolean) {
			this.plugin.settings[key] = value;
			return this.plugin.saveData(this.plugin.settings);
		}
	},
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

test('the matcher changes only after a successful write and resets when rules are removed', async () => {
	const { start } = await createVaultSettings({
		...legacy,
		exclusions: [{ type: 'wildcard', pattern: 'old*' }],
	});
	const plugin = await start();
	const next = { exclusions: [{ type: 'wildcard', pattern: 'new*' }] };
	const pending = Promise.withResolvers<void>();
	vi.spyOn(plugin, 'saveData').mockReturnValueOnce(pending.promise);
	const saving = plugin.saveSettings(next);
	expect(plugin.isExcluded('OLD note')).toBe(true);
	expect(plugin.isExcluded('new note')).toBe(false);
	pending.reject(new Error('write failed'));
	await expect(saving).rejects.toThrow('write failed');
	expect(plugin.isExcluded('old note')).toBe(true);
	expect(plugin.isExcluded('new note')).toBe(false);
	expect(plugin.settings.exclusions[0]?.pattern).toBe('old*');

	await plugin.saveSettings(next);
	expect(plugin.isExcluded('old note')).toBe(false);
	expect(plugin.isExcluded('NEW note')).toBe(true);
	expect(plugin.settings.exclusions).toEqual(next.exclusions);
	await plugin.saveSettings({ exclusions: [] });
	expect(plugin.isExcluded('new note')).toBe(false);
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
