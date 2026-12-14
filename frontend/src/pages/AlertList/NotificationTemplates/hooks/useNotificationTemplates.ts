import { QueryKey, useQuery, UseQueryResult } from 'react-query';

import { LIST_NOTIFICATION_TEMPLATES_QUERY_KEY } from '../constants';
import { listMockNotificationTemplates } from '../mocks';
import type { ListNotificationTemplates200 } from '../types';

/** Shaped like the orval hook the API will generate; only the body swaps. */
export function useNotificationTemplates(): UseQueryResult<
	ListNotificationTemplates200,
	Error
> & { queryKey: QueryKey } {
	const query = useQuery<ListNotificationTemplates200, Error>({
		queryKey: LIST_NOTIFICATION_TEMPLATES_QUERY_KEY,
		queryFn: listMockNotificationTemplates,
	});

	return { ...query, queryKey: LIST_NOTIFICATION_TEMPLATES_QUERY_KEY };
}
