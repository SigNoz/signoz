import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { HtmlTagDescriptor } from 'vite';

import { inlineBootGuardPlugin } from '../inlineBootGuardPlugin';

function readBootGuardFile(name: string): string {
	return readFileSync(resolve(__dirname, '../boot-guard', name), 'utf8');
}

describe('inlineBootGuardPlugin', () => {
	it('inlines the boot guard style and script into the head', () => {
		const transform = inlineBootGuardPlugin()
			.transformIndexHtml as () => HtmlTagDescriptor[];

		expect(transform()).toStrictEqual([
			{
				tag: 'style',
				children: readBootGuardFile('bootGuard.css'),
				injectTo: 'head',
			},
			{
				tag: 'script',
				children: readBootGuardFile('bootGuard.js'),
				injectTo: 'head',
			},
		]);
	});

	it('runs only in the build, so the dev error overlay stays visible', () => {
		expect(inlineBootGuardPlugin().apply).toBe('build');
	});
});
