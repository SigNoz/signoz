import { GeneratedAPIInstance } from 'api/generatedAPIInstance';
import { useQuery, type UseQueryResult } from 'react-query';

import type {
	ApiEnvelope,
	TemplatePreview,
	TemplatePreviewRequest,
} from './types';

export const TEMPLATE_PREVIEW_URL = '/api/v2/rules/editor/template_preview';

/**
 * Shaped like the orval hook the API will generate, which replaces it.
 * Callers debounce the body: every distinct one is a request.
 */
export const useTemplatePreview = (
	data: TemplatePreviewRequest,
	{ enabled = true }: { enabled?: boolean } = {},
): UseQueryResult<ApiEnvelope<TemplatePreview>, Error> =>
	useQuery({
		queryKey: [TEMPLATE_PREVIEW_URL, data],
		queryFn: ({ signal }) =>
			GeneratedAPIInstance<ApiEnvelope<TemplatePreview>>({
				url: TEMPLATE_PREVIEW_URL,
				method: 'POST',
				data,
				signal,
			}),
		enabled,
		keepPreviousData: true,
	});
