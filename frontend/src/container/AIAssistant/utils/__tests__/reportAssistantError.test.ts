import * as Sentry from '@sentry/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { ErrorCodeDTO, type ErrorResponseDTO } from '@signozhq/noz-client';
import { SSEStreamError } from 'api/ai-assistant/chat';

import { reportAssistantError } from '../reportAssistantError';

jest.mock('@sentry/react', () => ({
	captureException: jest.fn(),
}));

const mockCaptureException = jest.mocked(Sentry.captureException);

function restError(
	status: number,
	code: ErrorCodeDTO,
): AxiosError<ErrorResponseDTO> {
	const config = { headers: new AxiosHeaders() };
	return new AxiosError('Request failed', undefined, config, undefined, {
		status,
		statusText: '',
		headers: {},
		config,
		data: { error: { code, message: 'backend message' } },
	});
}

describe('reportAssistantError', () => {
	beforeEach(() => {
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
		mockCaptureException.mockClear();
	});

	it('reports an unexpected error tagged with the feature and operation', () => {
		const err = restError(500, ErrorCodeDTO.internal_error);

		reportAssistantError('sendMessage', err);

		expect(mockCaptureException).toHaveBeenCalledWith(err, {
			tags: { feature: 'noz', operation: 'sendMessage' },
		});
	});

	it.each([
		['a quota limit', restError(429, ErrorCodeDTO.daily_message_limit)],
		['a permission error', restError(403, ErrorCodeDTO.permission_denied)],
		['a busy thread', restError(409, ErrorCodeDTO.thread_busy)],
		['an invalid request', restError(422, ErrorCodeDTO.validation_error)],
		[
			'an invalid connector config',
			restError(422, ErrorCodeDTO.connector_validation_failed),
		],
		[
			'rejected connector credentials',
			restError(400, ErrorCodeDTO.connector_auth_invalid),
		],
		[
			'an unreachable connector',
			restError(502, ErrorCodeDTO.connector_unreachable),
		],
		[
			'a taken connector slug',
			restError(409, ErrorCodeDTO.connector_slug_conflict),
		],
		[
			'a connector edited elsewhere',
			restError(409, ErrorCodeDTO.connector_generation_conflict),
		],
		['a deleted connector', restError(404, ErrorCodeDTO.connector_not_found)],
		[
			'a connector setup in progress',
			restError(409, ErrorCodeDTO.idempotency_in_progress),
		],
		['an unauthorized stream', new SSEStreamError(401, 'Unauthorized')],
		['a forbidden stream', new SSEStreamError(403, 'Forbidden')],
		['a rate-limited stream', new SSEStreamError(429, 'Too Many Requests')],
		['a dropped connection in Chromium', new TypeError('Failed to fetch')],
		['a dropped stream in Chromium', new TypeError('network error')],
		[
			'a dropped connection in Firefox',
			new TypeError('NetworkError when attempting to fetch resource.'),
		],
		['a dropped connection in Safari', new TypeError('Load failed')],
	])('does not report %s', (_, err) => {
		reportAssistantError('sendMessage', err);

		expect(mockCaptureException).not.toHaveBeenCalled();
	});
});
