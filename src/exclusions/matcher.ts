import { isSupportedRule, type StoredExclusionRule } from './types';
import { validateWildcard } from './validation';

type Matcher = (basename: string) => boolean;

function compileWildcard(pattern: string): Matcher {
	if (!pattern.includes('*')) return (name) => name === pattern;

	// Reserve both ends first so a literal cannot match overlapping characters.
	const parts = pattern.split(/\*+/);
	const prefix = parts.shift() ?? '';
	const suffix = parts.pop() ?? '';
	return (name) => {
		if (!name.startsWith(prefix) || !name.endsWith(suffix)) return false;
		const end = name.length - suffix.length;
		let offset = prefix.length;
		for (const part of parts) {
			const start = name.indexOf(part, offset);
			if (start === -1) return false;
			offset = start + part.length;
		}
		return offset <= end;
	};
}

/** Accept the guard's basename directly: dots remaining after extension removal are literal. */
export function createExclusionMatcher(rules: readonly StoredExclusionRule[]): Matcher {
	const patterns = new Set<string>();
	for (const rule of rules) {
		if (!isSupportedRule(rule)) continue;
		const result = validateWildcard(rule.pattern);
		if (!('error' in result)) patterns.add(result.pattern.toLowerCase());
	}
	const matchers = Array.from(patterns, compileWildcard);

	return (basename) => {
		const name = basename.toLowerCase();
		return matchers.some((matches) => matches(name));
	};
}

if (import.meta.vitest) {
	const { describe, expect, it } = import.meta.vitest;

	describe('createExclusionMatcher', () => {
		it.each([
			['index', 'INDEX', true],
			['index', 'my-index', false],
			['index', 'index-copy', false],
			['Untitled*', 'Untitled', true],
			['*-draft', 'plan-DRAFT', true],
			['v1.0', 'v1.0', true],
			['v1.0', 'v1x0', false],
			['README.md', 'README', false],
			['[x]+(a)?', '[x]+(a)?', true],
			['a?b', 'acb', false],
			['A*B*', 'ab', true],
			['*a*b*', 'before-after', false],
			['abc*bc', 'abc', false],
			['*ab*bc', 'abc', false],
			['*ab*bc', 'abbc', true],
		] as const)('matches %s against %s', (pattern, basename, expected) => {
			const matches = createExclusionMatcher([{ type: 'wildcard', pattern }]);
			expect(matches(basename)).toBe(expected);
		});

		it('matches Chinese text with a single wildcard', () => {
			const matches = createExclusionMatcher([{ type: 'wildcard', pattern: '会议纪要*草稿' }]);
			expect(matches('会议纪要项目讨论草稿')).toBe(true);
			expect(matches('会议纪要项目讨论正式版')).toBe(false);
		});

		it('treats consecutive wildcards as one wildcard', () => {
			const matches = createExclusionMatcher([{ type: 'wildcard', pattern: 'meeting-**-draft' }]);
			expect(matches('meeting--draft')).toBe(true);
			expect(matches('meeting-2026-draft')).toBe(true);
			expect(matches('meeting-draft')).toBe(false);
		});

		it('matches any supported rule and ignores unsupported types', () => {
			const matches = createExclusionMatcher([
				{ type: 'regex', pattern: 'ignore*' },
				{ type: 'wildcard', pattern: 'index' },
				{ type: 'wildcard', pattern: ' Meeting-* ' },
			]);
			expect(matches('index')).toBe(true);
			expect(matches('meeting-1')).toBe(true);
			expect(matches('ignore-me')).toBe(false);
		});

		it('keeps protection when no usable rules exist', () => {
			expect(createExclusionMatcher([])('index')).toBe(false);
			const matches = createExclusionMatcher([
				{ type: 'wildcard', pattern: ' ' },
				{ type: 'wildcard', pattern: ' *** ' },
			]);
			expect(matches('index')).toBe(false);
			expect(matches('')).toBe(false);
		});
	});
}
