import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { HtmlTagDescriptor } from 'vite';

import { inlineBootGuard } from '../inlineBootGuard';

function readBootGuardFile(name: string): string {
	return readFileSync(resolve(__dirname, '../../boot-guard', name), 'utf8');
}

describe('inlineBootGuard', () => {
	it('inlines the boot guard style and script into the head', () => {
		const transform = inlineBootGuard()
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
});
