import { readFileSync } from 'node:fs';
import { test, expect } from 'vitest';
import { loadNameGuardSettings } from '../src/settings-data';
import { createExclusionMatcher } from '../src/exclusions/matcher';

test('only valid wildcard rules affect matching after loading mixed settings', () => {
	const exclusions = [
		{ type: 'wildcard', pattern: '  ' },
		{ type: 'wildcard', pattern: ' ** ' },
		{ type: 'regex', pattern: 'other*' },
		{ type: 'wildcard', pattern: ' Index ' },
		{ type: 'wildcard', pattern: 'index' },
	];
	const settings = loadNameGuardSettings({ exclusions });
	const matches = createExclusionMatcher(settings.exclusions);
	expect(matches('INDEX')).toBe(true);
	expect(matches('other')).toBe(false);
	expect(matches('')).toBe(false);
	expect(settings.exclusions).toEqual(exclusions);
});

test('settings tab exposes declarative definitions with a fallback renderer', () => {
	const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
	const source = readFileSync('src/settings.ts', 'utf8');
	const exposedKeys = Array.from(source.matchAll(/key: '([^']+)'/g), (match) => match[1]);

	expect(manifest.minAppVersion).toBe('1.8.7');
	expect(source).toMatch(/getSettingDefinitions\s*\(/);
	expect(source).toContain('display(): void');
	expect(exposedKeys).toEqual(['markdownOnly', 'showReleaseNotes']);
});

test('stored settings cannot override hidden controls', () => {
	const source = readFileSync('src/main.ts', 'utf8');
	const settings = loadNameGuardSettings({
		enabled: false,
		onlyInShortestMode: false,
		guardRename: false,
		guardCopy: true,
		markdownOnly: false,
		showNotice: false,
		showReleaseNotes: false,
		previousRelease: '0.0.2',
	});

	expect(source).toContain('loadNameGuardSettings');
	expect(source).not.toContain('Object.assign');
	expect(settings).toEqual({
		markdownOnly: false,
		exclusions: [],
		showReleaseNotes: false,
		previousRelease: '0.0.2',
	});
});

test('upgrading legacy settings keeps existing values without adding sample rules', () => {
	const legacy = { markdownOnly: false, showReleaseNotes: false, previousRelease: '0.0.5' };
	const settings = loadNameGuardSettings(legacy);
	expect(settings).toEqual({ ...legacy, exclusions: [] });
	expect(legacy).not.toHaveProperty('exclusions');
	settings.exclusions.push({ type: 'wildcard', pattern: 'index' });
	expect(loadNameGuardSettings(legacy).exclusions).toEqual([]);
	expect(loadNameGuardSettings(null).exclusions).toEqual([]);
});

test('malformed exclusions do not prevent loading valid rules', () => {
	const rule = { type: 'wildcard', pattern: 'Untitled*' };
	const load = (exclusions: unknown) =>
		loadNameGuardSettings(JSON.parse(JSON.stringify({ exclusions }))).exclusions;
	expect(load('invalid')).toEqual([]);
	expect(load([null, {}, { type: 'wildcard', pattern: 1 }, rule])).toEqual([rule]);
});

test('a settings round trip preserves unknown rule types and additional fields', () => {
	const exclusions = [
		{ type: 'wildcard', pattern: 'index', enabled: false },
		{ type: 'regex', pattern: '^Daily', flags: 'i' },
	];
	const saved = JSON.stringify(loadNameGuardSettings({ exclusions }));
	expect(loadNameGuardSettings(JSON.parse(saved)).exclusions).toEqual(exclusions);
});
