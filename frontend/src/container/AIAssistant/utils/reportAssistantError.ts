import * as Sentry from '@sentry/react';
import { ErrorCodeDTO } from '@signozhq/noz-client';

import { resolveAssistantError } from './resolveAssistantError';

// Account and thread states the UI already explains. Quota limits are skipped
// too; aborts, 401/403 and network drops are dropped by the global Sentry filter.
const EXPECTED_ERROR_CODES = new Set<ErrorCodeDTO>([
	ErrorCodeDTO.permission_denied,
	ErrorCodeDTO.user_disabled,
	ErrorCodeDTO.org_disabled,
	ErrorCodeDTO.thread_busy,
	ErrorCodeDTO.thread_has_active_execution,
]);

// `SSEStreamError` carries only a status, which the global filter does not read.
const EXPECTED_STREAM_STATUSES = new Set([401, 403, 429]);

function isExpectedAssistantError(err: unknown): boolean {
	const status = (err as { status?: number } | undefined)?.status;
	if (status !== undefined && EXPECTED_STREAM_STATUSES.has(status)) {
		return true;
	}
	const { code, isRateLimit } = resolveAssistantError(err, '');
	return isRateLimit || (code !== undefined && EXPECTED_ERROR_CODES.has(code));
}

export function reportAssistantError(operation: string, err: unknown): void {
	// eslint-disable-next-line no-console
	console.error(`[AIAssistant] ${operation} failed:`, err);
	if (isExpectedAssistantError(err)) {
		return;
	}
	Sentry.captureException(err, { tags: { feature: 'noz', operation } });
}
