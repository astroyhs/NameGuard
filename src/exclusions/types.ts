// Saved rules may use a type introduced by a newer plugin version.
export interface StoredExclusionRule {
	type: string;
	pattern: string;
}

export interface WildcardExclusion extends StoredExclusionRule {
	type: 'wildcard';
}

export type ExclusionRule = WildcardExclusion;

export function isSupportedRule(rule: StoredExclusionRule): rule is ExclusionRule {
	return rule.type === 'wildcard';
}

export function isStoredExclusionRule(value: unknown): value is StoredExclusionRule {
	return (
		typeof value === 'object' &&
		value !== null &&
		'type' in value &&
		typeof value.type === 'string' &&
		'pattern' in value &&
		typeof value.pattern === 'string'
	);
}
