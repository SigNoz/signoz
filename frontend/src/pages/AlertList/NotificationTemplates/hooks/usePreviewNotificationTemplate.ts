import { useQuery, UseQueryResult } from 'react-query';

import { previewMockNotificationTemplate } from '../previewMocks';
import type {
	PreviewNotificationTemplate200,
	TemplatePreviewRequest,
} from '../types';

const PREVIEW_NOTIFICATION_TEMPLATE_URL =
	'/api/v1/notification_templates/preview';

/** Shaped like the orval hook the API will generate; only the body swaps. */
export function usePreviewNotificationTemplate(
	request: TemplatePreviewRequest,
	{ enabled = true }: { enabled?: boolean } = {},
): UseQueryResult<PreviewNotificationTemplate200, Error> {
	return useQuery<PreviewNotificationTemplate200, Error>({
		queryKey: [PREVIEW_NOTIFICATION_TEMPLATE_URL, request],
		queryFn: () => previewMockNotificationTemplate(request),
		enabled,
		keepPreviousData: true,
	});
}
