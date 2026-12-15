import { Setting, type ExtraButtonComponent, type SettingDefinitionList } from 'obsidian';
import type { ExclusionRule } from './types';

// Preview only. These rules are never saved or used by the guard.
const SAMPLE_EXCLUSIONS: readonly ExclusionRule[] = [
	{ type: 'wildcard', pattern: 'index' },
	{ type: 'wildcard', pattern: 'README' },
	{ type: 'wildcard', pattern: 'Untitled*' },
];

function configureAddButton(button: ExtraButtonComponent): void {
	button.setIcon('plus').setTooltip('Add pattern').setDisabled(true);
}

const description = {
	name: 'Allow duplicate names matching any of these patterns.',
	desc: 'Obsidian may rewrite existing links when names repeat. These sample patterns are inactive.',
};

export function defineExclusionList() {
	return {
		type: 'list',
		heading: 'Excluded name patterns',
		extraButtons: [configureAddButton],
		items: [description, ...SAMPLE_EXCLUSIONS.map(({ pattern }) => ({ name: pattern }))],
	} satisfies SettingDefinitionList;
}

export function displayExclusionList(container: HTMLElement): void {
	const { heading, items } = defineExclusionList();
	new Setting(container).setName(heading).setHeading().addExtraButton(configureAddButton);
	for (const item of items) {
		const row = new Setting(container).setName(item.name);
		if (item === description) row.setDesc(description.desc);
	}
}
