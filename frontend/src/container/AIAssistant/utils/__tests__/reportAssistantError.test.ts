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
