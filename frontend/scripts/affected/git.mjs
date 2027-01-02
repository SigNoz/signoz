import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const REPO = execFileSync('git', ['rev-parse', '--show-toplevel'], {
	cwd: import.meta.dirname,
	encoding: 'utf8',
}).trim();

const DEP_FIELDS = ['dependencies', 'devDependencies'];

export function git(...args) {
	return execFileSync('git', args, { cwd: REPO, encoding: 'utf8' }).trim();
}

const lines = (out) => out.split('\n').filter(Boolean);

// Repo-relative paths under frontend/ and tests/e2e/ that differ from mergeBase, uncommitted included.
export function changedFiles(mergeBase) {
	const scope = ['frontend', 'tests/e2e'];
	const tracked = lines(git('diff', '--name-only', mergeBase, '--', ...scope));
	const untracked = lines(
		git('ls-files', '--others', '--exclude-standard', '--', ...scope),
	);
	return [...new Set([...tracked, ...untracked])].filter((f) =>
		existsSync(path.join(REPO, f)),
	);
}

// Changed package names, or null when anything besides dependency versions changed.
export function changedPackages(mergeBase, pkgJson) {
	const before = JSON.parse(git('show', `${mergeBase}:${pkgJson}`));
	const after = JSON.parse(readFileSync(path.join(REPO, pkgJson), 'utf8'));
	const strip = (pkg) =>
		JSON.stringify({
			...pkg,
			...Object.fromEntries(DEP_FIELDS.map((k) => [k, null])),
		});
	if (strip(before) !== strip(after)) {
		return null;
	}
	const names = new Set(
		DEP_FIELDS.flatMap((k) => Object.keys({ ...before[k], ...after[k] })),
	);
	return [...names].filter((n) =>
		DEP_FIELDS.some((k) => before[k]?.[n] !== after[k]?.[n]),
	);
}

export function importersOf(pkg, dir) {
	const out = spawnSync(
		'git',
		['grep', '-lE', `['"]${pkg}(/[^'"]*)?['"]`, '--', dir],
		{
			cwd: REPO,
			encoding: 'utf8',
		},
	).stdout;
	return lines(out);
}
