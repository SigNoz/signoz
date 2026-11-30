import type { UserConfig } from 'vite';

import type { ChunkPlanSetup } from './planChunks';

/** Adds the plan's group after the existing ones, so vendor and first-load groups win. */
export function applyChunkPlan(
	config: UserConfig,
	{ groupName, checks }: ChunkPlanSetup,
): UserConfig {
	const output = config.build?.rolldownOptions?.output;
	if (
		!output ||
		Array.isArray(output) ||
		typeof output.codeSplitting !== 'object'
	) {
		throw new Error(
			'chunk plan: build.rolldownOptions.output.codeSplitting must be an object',
		);
	}
	output.codeSplitting.groups = [
		...(output.codeSplitting.groups ?? []),
		{ name: groupName, includeDependenciesRecursively: false, debugName: 'plan' },
	];
	config.plugins = [...(config.plugins ?? []), checks];
	return config;
}
