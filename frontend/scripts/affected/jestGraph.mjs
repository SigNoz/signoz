import { spawnSync } from 'node:child_process';
import path from 'node:path';

export const FRONTEND = path.resolve(import.meta.dirname, '../..');

export function pnpm(args, cwd, stdio = 'inherit') {
	return spawnSync('pnpm', args, {
		cwd,
		encoding: 'utf8',
		stdio,
		maxBuffer: 64 * 1024 * 1024,
	});
}

// Absolute paths of files matching testMatch whose import graph reaches any of files.
export function relatedFiles(files, testMatch) {
	if (!files.length) {
		return [];
	}
	const match = testMatch ? ['--testMatch', ...testMatch] : [];
	const res = pnpm(
		['exec', 'jest', '--listTests', '--findRelatedTests', ...files, ...match],
		FRONTEND,
		'pipe',
	);
	if (res.status !== 0) {
		throw new Error(`jest --listTests failed:\n${res.stderr}`);
	}
	return res.stdout.split('\n').filter((l) => l.startsWith('/'));
}
