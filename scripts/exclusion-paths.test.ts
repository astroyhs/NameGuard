import { expect, test, vi } from 'vitest';
import { createExclusionMatcher } from '../src/exclusions/matcher';
import { shouldBlockCreate, shouldBlockRename } from '../src/uniqueness';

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
	const ctx = {
		enabled: true,
		onlyInShortestMode: true,
		markdownOnly: false,
		linkFormat: 'shortest',
		isExcluded: createExclusionMatcher([{ type: 'wildcard', pattern }]),
		basenameExists: vi.fn(() => true),
	};
	expect(shouldBlockCreate(path, ctx).block).toBe(!expected);
	expect(shouldBlockRename('Original', path, ctx).block).toBe(!expected);
	expect(ctx.basenameExists).toHaveBeenCalledTimes(expected ? 0 : 2);
});

test('a rename from an excluded name still checks the destination', () => {
	const ctx = {
		enabled: true,
		onlyInShortestMode: true,
		markdownOnly: true,
		linkFormat: 'shortest',
		isExcluded: createExclusionMatcher([{ type: 'wildcard', pattern: 'index' }]),
		basenameExists: vi.fn(() => true),
	};
	expect(shouldBlockRename('index', 'Notes/Design.md', ctx)).toEqual({
		block: true,
		basename: 'Design',
	});
	expect(ctx.basenameExists).toHaveBeenCalledWith('Design');
});

test('link format, file type and unchanged moves bypass both checks', () => {
	const ctx = {
		enabled: true,
		onlyInShortestMode: true,
		markdownOnly: true,
		linkFormat: 'shortest',
		isExcluded: vi.fn(() => false),
		basenameExists: vi.fn(() => true),
	};
	for (const [path, linkFormat] of [
		['A.md', 'relative'],
		['A.png', 'shortest'],
	] as const) {
		expect(shouldBlockCreate(path, { ...ctx, linkFormat }).block).toBe(false);
		expect(shouldBlockRename('B', path, { ...ctx, linkFormat }).block).toBe(false);
	}
	expect(shouldBlockRename('A', 'Archive/a.md', ctx).block).toBe(false);
	expect(ctx.isExcluded).not.toHaveBeenCalled();
	expect(ctx.basenameExists).not.toHaveBeenCalled();
});
