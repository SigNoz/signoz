import { useQuery, UseQueryResult } from 'react-query';

import { notificationTemplateQueryKey } from '../constants';
import { getMockNotificationTemplate } from '../mocks';
import type { GetNotificationTemplate200 } from '../types';

/** Shaped like the orval hook the API will generate; only the body swaps. */
export function useNotificationTemplate(
	id: string,
): UseQueryResult<GetNotificationTemplate200, Error> {
	return useQuery<GetNotificationTemplate200, Error>({
		queryKey: notificationTemplateQueryKey(id),
		queryFn: () => getMockNotificationTemplate(id),
		enabled: !!id,
	});
}
