import { isSupportedRule, type ExclusionRule, type StoredExclusionRule } from './types';

function normalizeWildcard(input: string) {
	return input.trim().replace(/\*+/g, '*');
}

export function validateWildcard(input: string) {
	const pattern = normalizeWildcard(input);
	if (!pattern) return { error: 'empty' } as const;
	if (pattern === '*') return { error: 'matches-all' } as const;
	return { pattern } as const;
}

export function validatePattern(
	input: string,
	rules: readonly StoredExclusionRule[],
	current?: ExclusionRule,
) {
	const result = validateWildcard(input);
	if ('error' in result) return result;
	const { pattern } = result;
	if (current && pattern === normalizeWildcard(current.pattern)) {
		return { error: 'unchanged' } as const;
	}

	const key = pattern.toLowerCase();
	for (const rule of rules) {
		if (rule === current || !isSupportedRule(rule)) continue;
		if (normalizeWildcard(rule.pattern).toLowerCase() === key) {
			return { error: 'duplicate' } as const;
		}
	}
	return { pattern } as const;
}
