import { useQuery, type UseQueryResult } from 'react-query';

import { getMockTemplateFunctions } from './mocks/backend';
import type { ApiEnvelope, TemplateFunction } from './types';

export const TEMPLATE_FUNCTIONS_URL = '/api/v2/template_functions';

/** Shaped like the orval hook the API will generate; only the body swaps. */
export const useTemplateFunctions = (): UseQueryResult<
	ApiEnvelope<TemplateFunction[]>,
	Error
> =>
	useQuery({
		queryKey: [TEMPLATE_FUNCTIONS_URL],
		queryFn: getMockTemplateFunctions,
		staleTime: Infinity,
	});
