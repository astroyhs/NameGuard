import { Setting, type SettingDefinitionList } from 'obsidian';
import type { ExclusionRule } from './types';

// Preview only. These rules are never saved or used by the guard.
const SAMPLE_EXCLUSIONS: readonly ExclusionRule[] = [
	{ type: 'wildcard', pattern: 'index' },
	{ type: 'wildcard', pattern: 'README' },
	{ type: 'wildcard', pattern: 'Untitled*' },
];

export function defineExclusionList() {
	return {
		type: 'list',
		heading: 'Excluded name patterns (preview)',
		items: SAMPLE_EXCLUSIONS.map(({ pattern }) => ({ name: pattern })),
	} satisfies SettingDefinitionList;
}

export function displayExclusionList(container: HTMLElement): void {
	const { heading, items } = defineExclusionList();
	new Setting(container).setName(heading).setHeading();
	for (const item of items) {
		new Setting(container).setName(item.name);
	}
}
