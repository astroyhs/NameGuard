import {
	Notice,
	PluginSettingTab,
	Setting,
	requireApiVersion,
	type App,
	type SettingDefinitionItem,
} from 'obsidian';
import NameGuardPlugin from './main';
import { defineExclusionList, displayExclusionList } from './exclusions/list';
import { isSupportedRule, type StoredExclusionRule } from './exclusions/types';
import { ExclusionEditModal } from './exclusions/edit-modal';
import { DEFAULT_SETTINGS, type NameGuardPluginSettings } from './settings-data';

type BooleanSettingKey = {
	[K in keyof NameGuardPluginSettings]: NameGuardPluginSettings[K] extends boolean ? K : never;
}[keyof NameGuardPluginSettings];

interface ToggleDefinition {
	name: string;
	desc: string;
	key: BooleanSettingKey;
}

/** Single source of truth shared by the declarative and imperative renderers. */
const TOGGLES: ToggleDefinition[] = [
	{
		name: 'Markdown notes only',
		desc: 'Only guard .md notes. Turn off to enforce unique names across every file type.',
		key: 'markdownOnly',
	},
	{
		name: 'Show release notes after each update',
		desc: 'Open a window with the latest changelog entries after upgrading to a newer version of the plugin.',
		key: 'showReleaseNotes',
	},
];

export class NameGuardSettingTab extends PluginSettingTab {
	plugin: NameGuardPlugin;
	private savingExclusions = false;

	constructor(app: App, plugin: NameGuardPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	private async saveExclusions(next: StoredExclusionRule[]): Promise<boolean> {
		if (this.savingExclusions) return false;
		this.savingExclusions = true;
		try {
			await this.plugin.saveSettings({ ...this.plugin.settings, exclusions: next });
			this.plugin.settings.exclusions = next;
		} catch {
			new Notice(
				next.length < this.plugin.settings.exclusions.length
					? 'Could not delete the pattern. It remains in the list.'
					: 'Could not save the pattern. Your changes are still in the editor.',
			);
			return false;
		} finally {
			this.savingExclusions = false;
		}
		if (requireApiVersion('1.13.0')) this.update();
		else this.renderLegacySettings();
		return true;
	}

	private exclusionList() {
		return defineExclusionList(
			this.plugin.settings.exclusions,
			(index) => {
				if (this.savingExclusions) return;
				const current = index === undefined ? undefined : this.plugin.settings.exclusions[index];
				if (index !== undefined && !current) return;
				if (current && !isSupportedRule(current)) return;
				new ExclusionEditModal(
					this.app,
					(rule) => {
						// The header button can outlive the array used to render the list.
						const next = [...this.plugin.settings.exclusions];
						if (index === undefined) next.push(rule);
						else next[index] = { ...current, ...rule };
						return this.saveExclusions(next);
					},
					() => this.plugin.settings.exclusions,
					current,
				).open();
			},
			(index) => {
				const { exclusions } = this.plugin.settings;
				const current = exclusions[index];
				if (!current || !isSupportedRule(current)) return;
				void this.saveExclusions(exclusions.filter((_, i) => i !== index));
			},
		);
	}

	getSettingDefinitions(): SettingDefinitionItem<keyof NameGuardPluginSettings>[] {
		const items: SettingDefinitionItem<keyof NameGuardPluginSettings>[] = [];
		for (const toggle of TOGGLES) {
			items.push({
				name: toggle.name,
				desc: toggle.desc,
				control: {
					type: 'toggle',
					key: toggle.key,
					defaultValue: DEFAULT_SETTINGS[toggle.key],
				},
			});
		}
		items.push(this.exclusionList());
		return items;
	}

	display(): void {
		this.renderLegacySettings();
	}

	private renderLegacySettings(): void {
		const { containerEl } = this;

		containerEl.empty();

		for (const toggle of TOGGLES) {
			new Setting(containerEl)
				.setName(toggle.name)
				.setDesc(toggle.desc)
				.addToggle((control) =>
					control.setValue(this.plugin.settings[toggle.key]).onChange(async (value) => {
						this.plugin.settings[toggle.key] = value;
						await this.plugin.saveSettings();
					}),
				);
		}
		displayExclusionList(containerEl, this.exclusionList());
	}
}
