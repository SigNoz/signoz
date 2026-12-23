import type { UserConfig } from 'vite';

import { applyChunkPlan } from '../applyChunkPlan';
import type { ChunkPlanSetup } from '../planChunks';

const setup: ChunkPlanSetup = {
	groupName: () => null,
	checks: { name: 'checks' },
};

describe('applyChunkPlan', () => {
	it('adds the plan group and the checks after the existing ones', () => {
		const vendor = { name: 'vendor' };
		const existing = { name: 'existing' };

		const config = applyChunkPlan(
			{
				plugins: [existing],
				build: {
					rolldownOptions: { output: { codeSplitting: { groups: [vendor] } } },
				},
			},
			setup,
		);

		expect(config.plugins).toStrictEqual([existing, setup.checks]);
		expect(config.build?.rolldownOptions?.output).toStrictEqual({
			codeSplitting: {
				groups: [
					vendor,
					{
						name: setup.groupName,
						includeDependenciesRecursively: false,
						debugName: 'plan',
					},
				],
			},
		});
	});

	it.each<[string, UserConfig]>([
		['no output', {}],
		['several outputs', { build: { rolldownOptions: { output: [{}] } } }],
		[
			'code splitting off',
			{ build: { rolldownOptions: { output: { codeSplitting: false } } } },
		],
	])('throws on a config with %s', (_label, config) => {
		expect(() => applyChunkPlan(config, setup)).toThrow(
			'codeSplitting must be an object',
		);
	});
});
