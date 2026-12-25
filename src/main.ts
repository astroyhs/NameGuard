import { Plugin } from 'obsidian';
import { isVersionNewerThanOther } from './changelog';
import { createExclusionMatcher } from './exclusions/matcher';
import { installNameGuard } from './name-guard';
import { ReleaseNotesModal } from './release-notes-modal';
import { NameGuardSettingTab } from './settings';
import { loadNameGuardSettings, type NameGuardPluginSettings } from './settings-data';

export default class NameGuardPlugin extends Plugin {
	settings!: NameGuardPluginSettings;
	isExcluded = createExclusionMatcher([]);

	async onload() {
		await this.loadSettings();

		// Wrap the vault mutation methods so duplicate names are blocked before
		// a file is ever created. Wrappers are restored on unload.
		installNameGuard(this);

		this.addCommand({
			id: 'show-release-notes',
			name: 'Show release notes',
			callback: () => {
				new ReleaseNotesModal(this.app, this, this.manifest.version).open();
			},
		});

		this.addSettingTab(new NameGuardSettingTab(this.app, this));

		this.app.workspace.onLayoutReady(() => this.maybeShowReleaseNotes());
	}

	private maybeShowReleaseNotes(): void {
		if (!this.settings.showReleaseNotes) return;
		const current = this.manifest.version;
		const previous = this.settings.previousRelease;
		if (!previous) {
			this.settings.previousRelease = current;
			void this.saveSettings();
			return;
		}
		if (!isVersionNewerThanOther(current, previous)) return;
		new ReleaseNotesModal(this.app, this, current).open();
	}

	onunload() {}

	async loadSettings() {
		this.settings = loadNameGuardSettings(
			(await this.loadData()) as Partial<NameGuardPluginSettings>,
		);
		this.isExcluded = createExclusionMatcher(this.settings.exclusions);
	}

	saveSettings(change?: Pick<NameGuardPluginSettings, 'exclusions'>) {
		if (change) {
			this.settings.exclusions = change.exclusions;
			this.isExcluded = createExclusionMatcher(change.exclusions);
		}
		return this.saveData(this.settings);
	}
}
