import { resolve } from 'node:path';
import type { ConfigEnv, Plugin, Rolldown, UserConfig } from 'vite';
import { build } from 'vite';

import { buildModel, relativeId } from './buildModel';
import { chunkPlanChecks } from './chunkPlanChecks';
import { churnRates, readChurnFile } from './churnRates';
import {
	CHUNK_PLAN_ENV,
	CHUNK_PLAN_PAGES_ENV,
	PLAN_TARGET,
	WRITE_LOCK,
} from './constants';
import { normalizeOutput } from './normalizeOutput';
import { type PagesCoverage, pagesCoverage, readPagesFile } from './pagesData';
import { staticPagesDepth } from './staticPagesDepth';
import { readLockFile, writeLockFile } from './planLock';
import { planTarget } from './planTarget';
import { staticPages } from './staticPages';
import type { ChunkGraph } from './types';

const PAGES_FILE = resolve(import.meta.dirname, 'pages.json');
const LOCK_FILE = resolve(import.meta.dirname, 'plan.lock.json');
const CHURN_FILE = resolve(import.meta.dirname, 'churn.json');

export interface ChunkPlanSetup {
	groupName: (moduleId: string) => string | null;
	checks: Plugin;
}

/** Production app builds only: not dev, preview, Storybook, or with the escape hatch set. */
export function shouldPlanChunks(env: ConfigEnv): boolean {
	return (
		env.command === 'build' &&
		!env.isPreview &&
		process.env.STORYBOOK !== 'true' &&
		process.env[CHUNK_PLAN_ENV] !== 'off'
	);
}

async function pass1Output(
	config: UserConfig,
	mode: string,
	root: string,
): Promise<Rolldown.RolldownOutput['output']> {
	const result = await build({
		...config,
		mode,
		root,
		configFile: false,
		logLevel: 'silent',
		build: {
			...config.build,
			write: false,
			emptyOutDir: false,
			sourcemap: false,
			reportCompressedSize: false,
		},
	});
	const outputs = (
		Array.isArray(result) ? result : [result]
	) as Rolldown.RolldownOutput[];
	const app = outputs.find((o) =>
		o.output.some((item) => item.fileName === 'index.html'),
	);
	return (app ?? outputs[0]).output;
}

function pageAudiences(pass1: ChunkGraph, root: string): PagesCoverage {
	const depth = staticPagesDepth(process.env[CHUNK_PLAN_PAGES_ENV]);
	if (depth !== null) {
		return { pages: staticPages(pass1, depth), missing: 0, total: 0 };
	}
	const buildIds = new Set(
		pass1.chunks.flatMap((c) =>
			Object.keys(c.modules).map((id) => relativeId(root, id)),
		),
	);
	return pagesCoverage(readPagesFile(PAGES_FILE), buildIds);
}

/**
 * Pass 1: builds `config` without writing and plans merges of lazy chunks from the
 * real chunk graph. `config` must leave out plugins with side effects (uploads, files).
 */
export async function planChunks(
	config: UserConfig,
	mode: string,
): Promise<ChunkPlanSetup> {
	const root = config.root ?? process.cwd();
	const pass1 = normalizeOutput(await pass1Output(config, mode, root), root);
	const coverage = pageAudiences(pass1, root);
	const plan = planTarget(buildModel(pass1, coverage.pages), {
		target: PLAN_TARGET,
		lock: readLockFile(LOCK_FILE),
		rate: churnRates(readChurnFile(CHURN_FILE)),
	});
	if (process.env[CHUNK_PLAN_ENV] === WRITE_LOCK) {
		writeLockFile(LOCK_FILE, plan.lock);
	}
	return {
		groupName: (moduleId) => plan.moduleGroup.get(moduleId) ?? null,
		checks: chunkPlanChecks({ root, pass1, plan, coverage }),
	};
}
