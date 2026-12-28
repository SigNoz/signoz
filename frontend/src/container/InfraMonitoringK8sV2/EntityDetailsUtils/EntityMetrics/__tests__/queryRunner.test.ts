import { queryRangeV5 } from 'api/generated/services/querier';
import { Querybuildertypesv5RequestTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { AxiosError, AxiosHeaders } from 'axios';

import { ENTITY_QUERY_RUNNER } from '../queryRunner';

jest.mock('api/generated/services/querier', () => ({
	queryRangeV5: jest.fn(),
}));

const mockQueryRange = jest.mocked(queryRangeV5);

const badRequest = (message: string): AxiosError =>
	new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
		status: 400,
		statusText: 'Bad Request',
		headers: {},
		config: { headers: new AxiosHeaders() },
		data: {
			status: 'error',
			error: { code: 'invalid_input', message, errors: [{ message }] },
		},
	});

const run = (): ReturnType<typeof ENTITY_QUERY_RUNNER.run> =>
	ENTITY_QUERY_RUNNER.run({
		panelId: 'p1',
		requestPayload: {
			requestType: Querybuildertypesv5RequestTypeDTO.time_series,
		},
	});

describe('ENTITY_QUERY_RUNNER', () => {
	it('answers a missing attribute with no results', async () => {
		mockQueryRange.mockRejectedValue(badRequest('key `k8s.pod.name` not found'));

		await expect(run()).resolves.toStrictEqual({
			status: 'success',
			data: { type: 'time_series', data: { results: [] } },
		});
	});

	it('passes any other failure through', async () => {
		const error = badRequest('unexpected token');
		mockQueryRange.mockRejectedValue(error);

		await expect(run()).rejects.toBe(error);
	});
});
