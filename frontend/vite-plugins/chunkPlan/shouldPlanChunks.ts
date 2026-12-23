import type { ConfigEnv } from 'vite';

import { CHUNK_PLAN_ENV } from './constants';

/** Production app builds only: not dev, preview, Storybook, or with the escape hatch set. */
export function shouldPlanChunks(env: ConfigEnv): boolean {
	return (
		env.command === 'build' &&
		!env.isPreview &&
		process.env.STORYBOOK !== 'true' &&
		process.env[CHUNK_PLAN_ENV] !== 'off'
	);
}
