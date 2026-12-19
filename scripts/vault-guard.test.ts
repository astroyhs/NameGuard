import { expect, test, vi } from 'vitest';
import { TFile } from 'obsidian';
import { createExclusionMatcher } from '../src/exclusions/matcher';
import { installNameGuard } from '../src/name-guard';
import type NameGuardPlugin from '../src/main';

vi.mock('obsidian', () => ({
	TFile: class {},
	Notice: class {
		messageEl = { addClass: vi.fn() };
	},
}));

function setup(format: string, markdownOnly: boolean) {
	const writes = {
		create: vi.fn(async (_path: string, _body: string) => undefined),
		createBinary: vi.fn(async (_path: string, _data: ArrayBuffer) => undefined),
		rename: vi.fn(async (_file: TFile, _path: string) => undefined),
	};
	const vault = {
		...writes,
		getConfig: () => format,
		getFiles: () => [{ basename: 'Image' }],
	};
	const resolve = vi.fn((name: string) => (name === 'Image' ? null : { path: `old/${name}.md` }));
	const plugin = {
		app: { vault, metadataCache: { getFirstLinkpathDest: resolve } },
		settings: { markdownOnly },
		isExcluded: createExclusionMatcher([{ type: 'wildcard', pattern: 'index*' }]),
		register: vi.fn(),
	};
	installNameGuard(plugin as unknown as NameGuardPlugin);
	return { vault, writes, resolve, plugin };
}

for (const format of ['shortest', 'relative', 'absolute']) {
	for (const markdownOnly of [true, false]) {
		test(`vault operations with ${format} links and markdownOnly=${markdownOnly}`, async () => {
			const { vault, writes } = setup(format, markdownOnly);
			const guarded = format === 'shortest';
			const check = async (op: Promise<unknown>, blocked: boolean) => {
				if (blocked) await expect(op).rejects.toThrow('NameGuard blocked');
				else await expect(op).resolves.toBeUndefined();
			};
			// Empty notes and prefilled notes share the same Vault.create entry point.
			for (const body of ['', '# Template']) {
				await check(vault.create('new/Note.md', body), guarded);
				await check(vault.create('new/INDEX.md', body), false);
			}
			expect(writes.create).toHaveBeenCalledTimes(guarded ? 2 : 4);
			const data = new ArrayBuffer(4);
			await check(vault.createBinary('new/Image.png', data), guarded && !markdownOnly);
			await check(vault.createBinary('new/index.png', data), false);
			expect(writes.createBinary).toHaveBeenCalledTimes(guarded && !markdownOnly ? 1 : 2);
			const file = Object.assign(new TFile(), { basename: 'Draft' });
			await check(vault.rename(file, 'new/Note.md'), guarded);
			await check(vault.rename(file, 'new/Draft.md'), false);
			await check(vault.rename(file, 'new/index.md'), false);
			expect(writes.rename).toHaveBeenCalledTimes(guarded ? 2 : 3);
		});
	}
}

test('installed vault wrappers use the latest matcher without reinstalling', async () => {
	const { vault, plugin, resolve } = setup('shortest', true);
	await vault.create('A/index.md', '');
	expect(resolve).not.toHaveBeenCalled();
	plugin.isExcluded = createExclusionMatcher([]);
	await expect(vault.create('B/index.md', '')).rejects.toThrow('NameGuard blocked');
});
