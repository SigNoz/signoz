import type { ConfigEnv, Plugin, Rolldown, UserConfig } from 'vite';
import { build } from 'vite';

import { buildModel } from './buildModel';
import { chunkPlanChecks } from './chunkPlanChecks';
import { CHUNK_PLAN_ENV, PLAN_TARGET, STATIC_PAGES_DEPTH } from './constants';
import { normalizeOutput } from './normalizeOutput';
import { planTarget } from './planTarget';
import { staticPages } from './staticPages';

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
	const pages = staticPages(pass1, STATIC_PAGES_DEPTH);
	const plan = planTarget(buildModel(pass1, pages), { target: PLAN_TARGET });
	return {
		groupName: (moduleId) => plan.moduleGroup.get(moduleId) ?? null,
		checks: chunkPlanChecks({ root, pass1, plan, pages }),
	};
}
