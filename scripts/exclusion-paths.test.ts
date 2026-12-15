import { expect, test } from 'vitest';
import { createExclusionMatcher } from '../src/exclusions/matcher';
import { shouldBlockCreate } from '../src/uniqueness';

test.each([
	['index', 'Projects/INDEX.md', true],
	['index', 'my-index.md', false],
	['Untitled*', 'Untitled.md', true],
	['*-draft', 'Notes/plan-draft.md', true],
	['v1.0', 'v1.0.md', true],
	['README.md', 'README.md', false],
	['README.md', 'README.md.md', true],
	['index', 'index/other.md', false],
	['*.*', 'Notes.v1/plan.md', false],
	['*.*', 'Notes/plan.v1.md', true],
	['* *', 'Notes/AB.md', false],
	['* *', 'Notes/A B.md', true],
	['.hidden', 'Notes/.hidden', true],
	['*.tar', 'archive.tar.gz', true],
] as const)('pattern %s against the basename of %s', (pattern, path, expected) => {
	const { basename } = shouldBlockCreate(path, {
		enabled: true,
		onlyInShortestMode: true,
		markdownOnly: false,
		linkFormat: 'shortest',
		isExcluded: () => false,
		basenameExists: () => false,
	});
	const matches = createExclusionMatcher([{ type: 'wildcard', pattern }]);
	expect(matches(basename)).toBe(expected);
});
