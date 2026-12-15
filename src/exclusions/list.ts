import { Setting, type App, type ExtraButtonComponent, type SettingDefinitionList } from 'obsidian';
import { ExclusionEditModal } from './edit-modal';
import type { ExclusionRule } from './types';

// Preview only. These rules are never saved or used by the guard.
const SAMPLE_EXCLUSIONS: readonly ExclusionRule[] = [
	{ type: 'wildcard', pattern: 'index' },
	{ type: 'wildcard', pattern: 'README' },
	{ type: 'wildcard', pattern: 'Untitled*' },
];

const description = {
	name: 'Allow duplicate names matching any of these patterns.',
	desc: 'Obsidian may rewrite existing links when names repeat. These sample patterns are inactive.',
};

function patternRow(app: App, rule: ExclusionRule) {
	const { pattern } = rule;
	return {
		name: pattern,
		render(row: Setting) {
			row.nameEl.addClass('name-guard-pattern');
			row.addExtraButton((button) => {
				const label = `Edit pattern “${pattern}”`;
				button
					.setIcon('pen-line')
					.setTooltip(label)
					.onClick(() => new ExclusionEditModal(app, rule).open());
				button.extraSettingsEl.setAttrs({ role: 'button', 'aria-label': label });
			});
			row.addExtraButton((button) => {
				const label = `Delete pattern “${pattern}”`;
				button.setIcon('trash-2').setTooltip(label).setDisabled(true);
				button.extraSettingsEl.setAttrs({
					role: 'button',
					'aria-label': label,
					'aria-disabled': 'true',
				});
			});
		},
	};
}

export function defineExclusionList(app: App) {
	const configureAddButton = (button: ExtraButtonComponent) => {
		button
			.setIcon('plus')
			.setTooltip('Add pattern')
			.onClick(() => new ExclusionEditModal(app).open());
	};
	return {
		type: 'list',
		heading: 'Excluded name patterns',
		extraButtons: [configureAddButton],
		items: [description, ...SAMPLE_EXCLUSIONS.map((rule) => patternRow(app, rule))],
	} satisfies SettingDefinitionList;
}

export function displayExclusionList(container: HTMLElement, app: App): void {
	const { heading, items, extraButtons } = defineExclusionList(app);
	const header = new Setting(container).setName(heading).setHeading();
	for (const configure of extraButtons) header.addExtraButton(configure);
	for (const item of items) {
		const row = new Setting(container).setName(item.name);
		if ('render' in item) item.render(row);
		else row.setDesc(item.desc);
	}
}
