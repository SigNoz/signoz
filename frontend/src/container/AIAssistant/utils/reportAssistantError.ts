import * as Sentry from '@sentry/react';
import { ErrorCodeDTO } from '@signozhq/noz-client';
import { StatusCodes } from 'http-status-codes';

import { resolveAssistantError } from './resolveAssistantError';

// Account and thread states the UI already explains. Quota limits are skipped
// too; the global Sentry filter drops aborts and Axios 401/403 and network drops.
const EXPECTED_ERROR_CODES = new Set<ErrorCodeDTO>([
	ErrorCodeDTO.permission_denied,
	ErrorCodeDTO.user_disabled,
	ErrorCodeDTO.org_disabled,
	ErrorCodeDTO.thread_busy,
	ErrorCodeDTO.thread_has_active_execution,
]);

// The stream uses `fetch`, whose failures the global filter does not recognise.
const EXPECTED_STREAM_STATUSES = new Set<number>([
	StatusCodes.UNAUTHORIZED,
	StatusCodes.FORBIDDEN,
	StatusCodes.TOO_MANY_REQUESTS,
]);

// A dropped `fetch` connection, as worded by Chromium, Firefox and Safari.
const DROPPED_CONNECTION_MESSAGE =
	/^(Failed to fetch|network error|NetworkError when attempting to fetch resource\.|Load failed)$/;

function hasExpectedStreamStatus(err: unknown): boolean {
	return (
		typeof err === 'object' &&
		err !== null &&
		'status' in err &&
		typeof err.status === 'number' &&
		EXPECTED_STREAM_STATUSES.has(err.status)
	);
}

function isDroppedConnection(err: unknown): boolean {
	return (
		err instanceof TypeError && DROPPED_CONNECTION_MESSAGE.test(err.message)
	);
}

function isExpectedAssistantError(err: unknown): boolean {
	if (hasExpectedStreamStatus(err) || isDroppedConnection(err)) {
		return true;
	}
	const { code, isRateLimit } = resolveAssistantError(err, '');
	return isRateLimit || (code !== undefined && EXPECTED_ERROR_CODES.has(code));
}

export function reportAssistantError(operation: string, err: unknown): void {
	// eslint-disable-next-line no-console -- Sentry runs only on cloud and enterprise.
	console.error(`[AIAssistant] ${operation} failed:`, err);
	if (isExpectedAssistantError(err)) {
		return;
	}
	Sentry.captureException(err, { tags: { feature: 'noz', operation } });
}
