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

function patternRow({ pattern }: ExclusionRule) {
	return {
		name: pattern,
		render(row: Setting) {
			row.nameEl.addClass('name-guard-pattern');
			for (const [icon, action] of [
				['pen-line', 'Edit'],
				['trash-2', 'Delete'],
			] as const) {
				row.addExtraButton((button) => {
					const label = `${action} pattern “${pattern}”`;
					button.setIcon(icon).setTooltip(label).setDisabled(true);
					button.extraSettingsEl.setAttrs({
						role: 'button',
						'aria-label': label,
						'aria-disabled': 'true',
					});
				});
			}
		},
	};
}

export function defineExclusionList() {
	return {
		type: 'list',
		heading: 'Excluded name patterns',
		extraButtons: [configureAddButton],
		items: [description, ...SAMPLE_EXCLUSIONS.map(patternRow)],
	} satisfies SettingDefinitionList;
}

export function displayExclusionList(container: HTMLElement): void {
	const { heading, items } = defineExclusionList();
	new Setting(container).setName(heading).setHeading().addExtraButton(configureAddButton);
	for (const item of items) {
		const row = new Setting(container).setName(item.name);
		if ('render' in item) item.render(row);
		else row.setDesc(item.desc);
	}
}
