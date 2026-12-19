import { isSupportedRule, type ExclusionRule, type StoredExclusionRule } from './types';

export function validateWildcard(input: string) {
	const pattern = input.trim();
	if (!pattern) return { error: 'empty' } as const;
	if (/^\*+$/.test(pattern)) return { error: 'matches-all' } as const;
	return { pattern } as const;
}

function wildcardKey(pattern: string) {
	return pattern.trim().toLowerCase().replace(/\*+/g, '*');
}

export function validatePattern(
	input: string,
	rules: readonly StoredExclusionRule[],
	current?: ExclusionRule,
) {
	const result = validateWildcard(input);
	if ('error' in result) return result;
	const { pattern } = result;
	if (pattern === current?.pattern.trim()) return { error: 'unchanged' } as const;

	const key = wildcardKey(pattern);
	for (const rule of rules) {
		if (rule === current || !isSupportedRule(rule)) continue;
		if (wildcardKey(rule.pattern) === key) return { error: 'duplicate' } as const;
	}
	return { pattern } as const;
}
