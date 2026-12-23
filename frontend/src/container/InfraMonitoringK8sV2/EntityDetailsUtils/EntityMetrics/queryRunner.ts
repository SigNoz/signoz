import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import { queryRangeV5 } from 'api/generated/services/querier';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { AxiosError } from 'axios';
import type { QueryRunner } from 'pages/DashboardPage/DashboardContainer/store/slices/editContextSlice';

import { isKeyNotFoundError } from '../utils';

/** An attribute the entity never reported fails the query; its chart is empty, not broken. */
export const ENTITY_QUERY_RUNNER: QueryRunner = {
	key: 'infra-entity',
	run: async ({ requestPayload, signal }) => {
		try {
			return await queryRangeV5(requestPayload, signal);
		} catch (error) {
			if (
				isKeyNotFoundError(
					convertToApiError(error as AxiosError<RenderErrorResponseDTO>),
				)
			) {
				return {
					status: 'success',
					data: { type: requestPayload.requestType, data: { results: [] } },
				};
			}
			throw error;
		}
	},
};
