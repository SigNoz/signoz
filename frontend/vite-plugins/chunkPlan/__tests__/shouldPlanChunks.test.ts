import type { ConfigEnv } from 'vite';

import { shouldPlanChunks } from '../shouldPlanChunks';

const BUILD: ConfigEnv = { command: 'build', mode: 'production' };

describe('shouldPlanChunks', () => {
	const { env } = process;

	beforeEach(() => {
		process.env = { ...env };
		delete process.env.STORYBOOK;
		delete process.env.SIGNOZ_CHUNK_PLAN;
	});

	afterEach(() => {
		process.env = env;
	});

	it('plans an app build', () => {
		expect(shouldPlanChunks(BUILD)).toBe(true);
	});

	it.each<[string, ConfigEnv]>([
		['dev', { ...BUILD, command: 'serve' }],
		['preview', { ...BUILD, isPreview: true }],
	])('skips %s', (_label, configEnv) => {
		expect(shouldPlanChunks(configEnv)).toBe(false);
	});

	it.each([
		['STORYBOOK', 'true'],
		['SIGNOZ_CHUNK_PLAN', 'off'],
	])('skips a build with %s=%s', (name, value) => {
		process.env[name] = value;

		expect(shouldPlanChunks(BUILD)).toBe(false);
	});
});
