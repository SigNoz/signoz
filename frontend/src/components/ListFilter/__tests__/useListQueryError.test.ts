import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import { AxiosError, AxiosHeaders } from 'axios';
import { renderHook } from 'tests/test-utils';

import { useListQueryError } from '../useListQueryError';

const CODES = ['list_filter_invalid'];

function rejection(code: string): AxiosError<RenderErrorResponseDTO> {
	const config = { headers: new AxiosHeaders() };
	return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, undefined, {
		status: 400,
		statusText: 'Bad Request',
		headers: {},
		config,
		data: {
			status: 'error',
			error: {
				code,
				message: 'invalid filter query',
				type: 'invalid-input',
				url: '',
				errors: [],
				suggestions: [],
			},
		},
	});
}

describe('useListQueryError', () => {
	it('is the API message for one of the codes', () => {
		const error = rejection('list_filter_invalid');

		const { result } = renderHook(() => useListQueryError(error, CODES));

		expect(result.current).toBe('invalid filter query');
	});

	it('is null for another code', () => {
		const error = rejection('internal');

		const { result } = renderHook(() => useListQueryError(error, CODES));

		expect(result.current).toBeNull();
	});

	it('is null without an error', () => {
		const { result } = renderHook(() => useListQueryError(null, CODES));

		expect(result.current).toBeNull();
	});
});
