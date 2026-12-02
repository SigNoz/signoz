import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { HtmlTagDescriptor, Plugin } from 'vite';

const BOOT_GUARD_DIR = resolve(__dirname, 'boot-guard');

function readBootGuardFile(name: string): string {
	return readFileSync(resolve(BOOT_GUARD_DIR, name), 'utf8');
}

export function inlineBootGuardPlugin(): Plugin {
	return {
		name: 'signoz:inline-boot-guard',
		apply: 'build',
		transformIndexHtml(): HtmlTagDescriptor[] {
			return [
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
			];
		},
	};
}
