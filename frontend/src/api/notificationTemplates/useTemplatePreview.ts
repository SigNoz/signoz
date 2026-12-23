import { useQuery, type UseQueryResult } from 'react-query';

import { getMockTemplatePreview } from './mocks/backend';
import type {
	ApiEnvelope,
	TemplatePreview,
	TemplatePreviewRequest,
} from './types';

export const TEMPLATE_PREVIEW_URL = '/api/v2/rules/editor/template_preview';

/**
 * Shaped like the orval hook the API will generate; only the body swaps.
 * Callers debounce the body: every distinct one is a request.
 */
export const useTemplatePreview = (
	data: TemplatePreviewRequest,
	{ enabled = true }: { enabled?: boolean } = {},
): UseQueryResult<ApiEnvelope<TemplatePreview>, Error> =>
	useQuery({
		queryKey: [TEMPLATE_PREVIEW_URL, data],
		queryFn: () => getMockTemplatePreview(data),
		enabled,
		keepPreviousData: true,
	});
