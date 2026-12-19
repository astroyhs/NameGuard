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
	private settingsWrite = Promise.resolve();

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
		const write = this.settingsWrite.then(async () => {
			// Read the committed rules only when this write reaches the front of the queue.
			const exclusions = change?.exclusions ?? this.settings.exclusions;
			await this.saveData({ ...this.settings, exclusions });
			this.settings.exclusions = exclusions;
			this.isExcluded = createExclusionMatcher(exclusions);
		});
		// Report failures to the caller without blocking subsequent saves.
		this.settingsWrite = write.catch(() => undefined);
		return write;
	}
}
