import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { FRONTEND } from './jestGraph.mjs';

const SRC = path.join(FRONTEND, 'src');
const read = (rel) => readFileSync(path.join(SRC, rel), 'utf8');

// Mounted around every page, so a change it reaches shows up as the shell, not as a page.
export const SHELL_ENTRY = path.join(SRC, 'container/AppLayout/index.tsx');

function resolveModule(spec) {
	const base = path.join(SRC, spec);
	const candidates = ['.tsx', '.ts', '/index.tsx', '/index.ts'].map(
		(ext) => base + ext,
	);
	return candidates.find(existsSync);
}

function routePaths() {
	const body = read('constants/routes.ts');
	return Object.fromEntries(
		[...body.matchAll(/^\s*(\w+):\s*'([^']+)'/gm)].map(([, k, v]) => [
			k,
			v.split('?')[0],
		]),
	);
}

function componentModules() {
	const body = read('AppRoutes/pageComponents.ts');
	const re =
		/export const (\w+) = Loadable\(\s*\(\)\s*=>\s*import\(\s*(?:\/\*[\s\S]*?\*\/\s*)?'([^']+)'/g;
	return Object.fromEntries(
		[...body.matchAll(re)].map(([, name, spec]) => [name, resolveModule(spec)]),
	);
}

// [{ file, paths }] for every page module the router mounts.
export function pageEntries() {
	const paths = routePaths();
	const modules = componentModules();
	const byFile = new Map();
	for (const [block] of read('AppRoutes/routes.ts').matchAll(/\{[^{}]*\}/g)) {
		const component = block.match(/component:\s*(\w+)/)?.[1];
		const pathLine = block.match(/path:\s*([^\n]+)/)?.[1] ?? '';
		const file = modules[component];
		if (!file) {
			continue;
		}
		const routeKeys = [...pathLine.matchAll(/ROUTES\.(\w+)/g)]
			.map(([, k]) => paths[k])
			.filter(Boolean);
		byFile.set(file, [...(byFile.get(file) ?? []), ...routeKeys]);
	}
	return [...byFile].map(([file, p]) => ({ file, paths: [...new Set(p)] }));
}
