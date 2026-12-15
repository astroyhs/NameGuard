import { Setting, type ExtraButtonComponent, type SettingDefinitionList } from 'obsidian';
import type { ExclusionRule } from './types';

// Preview only. These rules are never saved or used by the guard.
export const SAMPLE_EXCLUSIONS: readonly ExclusionRule[] = [
	{ type: 'wildcard', pattern: 'index' },
	{ type: 'wildcard', pattern: 'README' },
	{ type: 'wildcard', pattern: 'Untitled*' },
];

const description = {
	name: 'Allow duplicate names matching any of these patterns.',
	desc: 'Obsidian may rewrite existing links when names repeat. Preview only. Patterns are inactive and reset on reload.',
};

function patternRow(rule: ExclusionRule, edit: () => void, remove: () => void) {
	const { pattern } = rule;
	return {
		name: pattern,
		render(row: Setting) {
			row.nameEl.addClass('name-guard-pattern');
			row.addExtraButton((button) => {
				const label = `Edit pattern “${pattern}”`;
				button.setIcon('pen-line').setTooltip(label).onClick(edit);
				button.extraSettingsEl.setAttrs({ role: 'button', 'aria-label': label });
			});
			row.addExtraButton((button) => {
				const label = `Delete pattern “${pattern}”`;
				button.setIcon('trash-2').setTooltip(label).onClick(remove);
				button.extraSettingsEl.setAttrs({ role: 'button', 'aria-label': label });
			});
		},
	};
}

export function defineExclusionList(
	rules: readonly ExclusionRule[],
	openEditor: (index?: number) => void,
	remove: (index: number) => void,
) {
	const configureAddButton = (button: ExtraButtonComponent) => {
		button
			.setIcon('plus')
			.setTooltip('Add pattern')
			.onClick(() => openEditor());
	};
	return {
		type: 'list',
		heading: 'Excluded name patterns',
		extraButtons: [configureAddButton],
		items: [
			description,
			...rules.map((rule, index) =>
				patternRow(
					rule,
					() => openEditor(index),
					() => remove(index),
				),
			),
		],
	} satisfies SettingDefinitionList;
}

export function displayExclusionList(
	container: HTMLElement,
	list: ReturnType<typeof defineExclusionList>,
): void {
	const { heading, items, extraButtons } = list;
	const header = new Setting(container).setName(heading).setHeading();
	for (const configure of extraButtons) header.addExtraButton(configure);
	for (const item of items) {
		const row = new Setting(container).setName(item.name);
		if ('render' in item) item.render(row);
		else row.setDesc(item.desc);
	}
}
