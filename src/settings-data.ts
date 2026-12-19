import { isStoredExclusionRule, type StoredExclusionRule } from './exclusions/types';

export interface NameGuardPluginSettings {
	markdownOnly: boolean;
	exclusions: StoredExclusionRule[];
	showReleaseNotes: boolean;
	previousRelease: string;
}

export const DEFAULT_SETTINGS: NameGuardPluginSettings = {
	markdownOnly: true,
	exclusions: [],
	showReleaseNotes: true,
	previousRelease: '',
};

export function loadNameGuardSettings(
	data?: Partial<NameGuardPluginSettings> | null,
): NameGuardPluginSettings {
	return {
		markdownOnly: data?.markdownOnly ?? DEFAULT_SETTINGS.markdownOnly,
		exclusions: Array.isArray(data?.exclusions)
			? data.exclusions.filter(isStoredExclusionRule)
			: [],
		showReleaseNotes: data?.showReleaseNotes ?? DEFAULT_SETTINGS.showReleaseNotes,
		previousRelease: data?.previousRelease ?? DEFAULT_SETTINGS.previousRelease,
	};
}
