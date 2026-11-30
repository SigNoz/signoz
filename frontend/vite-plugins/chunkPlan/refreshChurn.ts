/**
 * Rewrites churn.json from git: how many of the last RELEASES minor releases changed each file under
 * src/, and each dependency in package.json. Run from frontend/: `node vite-plugins/chunkPlan/refreshChurn.ts`.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RELEASES = 20;
/** Files that never reach the bundle. */
const SKIP =
	/(\.(test|spec|stories)\.|__tests__|__mocks__|\.d\.ts$|\.md$|\.snap$)/;

const git = (...args: string[]): string =>
	execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });

const tags = git('tag', '--list', 'v0.*.0', '--sort=v:refname')
	.split('\n')
	.filter(Boolean)
	.slice(-RELEASES);
const points = [...tags, 'HEAD'];

const files: Record<string, number> = {};
const packages: Record<string, number> = {};
const deps = (ref: string): Record<string, string> => {
	const pkg = JSON.parse(git('show', `${ref}:frontend/package.json`));
	return { ...pkg.dependencies, ...pkg.devDependencies };
};
let before = deps(points[0]);
for (let i = 1; i < points.length; i++) {
	const changed = git(
		'diff',
		'--name-only',
		'--relative',
		'-M',
		points[i - 1],
		points[i],
		'--',
		'src',
	)
		.split('\n')
		.filter((file) => file && !SKIP.test(file));
	for (const file of changed) {
		files[file] = (files[file] ?? 0) + 1;
	}
	const after = deps(points[i]);
	for (const name of Object.keys(after)) {
		if (before[name] !== after[name]) {
			packages[name] = (packages[name] ?? 0) + 1;
		}
	}
	before = after;
}

const sorted = <T>(o: Record<string, T>): Record<string, T> =>
	Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
// Directory -> file name -> changes, so long path prefixes are stored once.
const byDir: Record<string, Record<string, number>> = {};
for (const [file, count] of Object.entries(files)) {
	const cut = file.lastIndexOf('/');
	const dir = file.slice(0, cut);
	byDir[dir] = { ...byDir[dir], [file.slice(cut + 1)]: count };
}
writeFileSync(
	resolve(import.meta.dirname, 'churn.json'),
	`${JSON.stringify({
		releases: points.length - 1,
		from: tags[0],
		dirs: sorted(
			Object.fromEntries(Object.entries(byDir).map(([d, f]) => [d, sorted(f)])),
		),
		packages: sorted(packages),
	})}\n`,
);
