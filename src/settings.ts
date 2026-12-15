import {
	PluginSettingTab,
	Setting,
	requireApiVersion,
	type App,
	type SettingDefinitionItem,
} from 'obsidian';
import NameGuardPlugin from './main';
import { defineExclusionList, displayExclusionList, SAMPLE_EXCLUSIONS } from './exclusions/list';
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
	private readonly exclusions = [...SAMPLE_EXCLUSIONS];

	constructor(app: App, plugin: NameGuardPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	private refreshExclusions(): void {
		if (requireApiVersion('1.13.0')) this.update();
		else this.renderLegacySettings();
	}

	private exclusionList() {
		return defineExclusionList(
			this.exclusions,
			(index) => {
				const current = index === undefined ? undefined : this.exclusions[index];
				new ExclusionEditModal(
					this.app,
					(rule) => {
						if (index === undefined) this.exclusions.push(rule);
						else this.exclusions[index] = rule;
						this.refreshExclusions();
					},
					current,
				).open();
			},
			(index) => {
				this.exclusions.splice(index, 1);
				this.refreshExclusions();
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
