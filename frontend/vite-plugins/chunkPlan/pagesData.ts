import { existsSync, readFileSync } from 'node:fs';

import type { PageModules } from './types';

/** Checked-in format: bit `i` of a module's mask means `pages[i]` loads it. */
export interface PagesFile {
	pages: string[];
	modules: Record<string, number>;
}

export interface PagesCoverage {
	pages: PageModules;
	/** Module ids of the file that the build no longer has. */
	missing: number;
	total: number;
}

export function decodePages(file: PagesFile): PageModules {
	const pages: PageModules = Object.fromEntries(
		file.pages.map((name) => [name, []]),
	);
	for (const [id, mask] of Object.entries(file.modules)) {
		file.pages.forEach((name, i) => {
			// Arithmetic rather than bit operators: masks may exceed 32 bits.
			if (Math.floor(mask / 2 ** i) % 2 === 1) {
				pages[name].push(id);
			}
		});
	}
	return pages;
}

export function readPagesFile(path: string): PageModules {
	if (!existsSync(path)) {
		return {};
	}
	return decodePages(JSON.parse(readFileSync(path, 'utf8')) as PagesFile);
}

/** Drops ids the build does not have, so renamed files fall back to dynamic-entry audiences. */
export function pagesCoverage(
	pages: PageModules,
	buildIds: Set<string>,
): PagesCoverage {
	const all = new Set(Object.values(pages).flat());
	const known = Object.fromEntries(
		Object.entries(pages).map(([name, ids]) => [
			name,
			ids.filter((id) => buildIds.has(id)),
		]),
	);
	const missing = [...all].filter((id) => !buildIds.has(id)).length;
	return { pages: known, missing, total: all.size };
}
