import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { REPO } from './git.mjs';

export const E2E = path.join(REPO, 'tests/e2e');

// A driver used by this many features is infrastructure; its URLs say nothing about a spec's pages.
const SHARED_FEATURE_COUNT = 5;

const feature = (spec) =>
	path.relative(path.join(E2E, 'tests'), spec).split(path.sep)[0];

function listSpecs(dir = path.join(E2E, 'tests')) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
		const full = path.join(dir, d.name);
		if (d.isDirectory()) {
			return listSpecs(full);
		}
		return d.name.endsWith('.spec.ts') ? [full] : [];
	});
}

function localImports(file) {
	const body = readFileSync(file, 'utf8');
	return [...body.matchAll(/(?:from|import)\s+'(\.[^']+)'/g)]
		.map(([, spec]) => path.resolve(path.dirname(file), spec))
		.map((base) =>
			[base, `${base}.ts`, `${base}/index.ts`].find(
				(f) => f.endsWith('.ts') && existsSync(f),
			),
		)
		.filter((f) => f?.startsWith(E2E));
}

function closure(spec) {
	const seen = new Set();
	const visit = (f) => {
		if (seen.has(f)) {
			return;
		}
		seen.add(f);
		localImports(f).forEach(visit);
	};
	visit(spec);
	return seen;
}

function routeRegex(route, nested) {
	const body = route.replace(/\/$/, '').replace(/:[^/]+/g, '[^/]+');
	return new RegExp(`^${body}${nested ? '(/.*)?' : '/?'}$`);
}

// The routes a URL literal from a spec lands on; `/dashboard/` comes from `/dashboard/${id}`.
function routesFor(literal, routes) {
	const probe = literal.endsWith('/') ? `${literal}x` : literal;
	const exact = routes.filter((r) => routeRegex(r, false).test(probe));
	if (exact.length) {
		return exact;
	}
	const nested = routes.filter((r) => routeRegex(r, true).test(probe));
	return nested.sort((a, b) => b.length - a.length).slice(0, 1);
}

export function e2eIndex(routes) {
	const specs = listSpecs();
	const deps = new Map(specs.map((s) => [s, closure(s)]));
	const users = new Map();
	for (const [spec, files] of deps) {
		files.forEach((f) =>
			users.set(f, new Set([...(users.get(f) ?? []), feature(spec)])),
		);
	}
	const shared = new Set(
		[...users]
			.filter(([, feats]) => feats.size >= SHARED_FEATURE_COUNT)
			.map(([f]) => f),
	);
	const specRoutes = new Map(
		specs.map((spec) => {
			const own = [...deps.get(spec)].filter((f) => f === spec || !shared.has(f));
			const literals = own.flatMap((f) =>
				[...readFileSync(f, 'utf8').matchAll(/['"`](\/[a-z][a-z0-9/_-]*)/gi)].map(
					([, l]) => l,
				),
			);
			const hit = literals
				.filter((l) => !l.startsWith('/api/'))
				.flatMap((l) => routesFor(l, routes));
			return [spec, new Set(hit)];
		}),
	);
	return { specs, deps, specRoutes, feature };
}

export function specsImporting(index, files) {
	const abs = new Set(files.map((f) => path.join(REPO, f)));
	return index.specs.filter((s) =>
		[...index.deps.get(s)].some((f) => abs.has(f)),
	);
}

export function specsVisiting(index, routes) {
	return index.specs.filter((s) =>
		routes.some((r) => index.specRoutes.get(s).has(r)),
	);
}
