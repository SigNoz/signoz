import { QueryKey, useQuery, UseQueryResult } from 'react-query';

import { LIST_NOTIFICATION_TEMPLATES_QUERY_KEY } from '../constants';
import { listMockNotificationTemplates } from '../mocks';
import type {
	ListNotificationTemplates200,
	ListNotificationTemplatesParams,
} from '../types';

/** Shaped like the orval hook the API will generate; only the body swaps. */
export function useNotificationTemplates(
	params?: ListNotificationTemplatesParams,
	{ enabled = true }: { enabled?: boolean } = {},
): UseQueryResult<ListNotificationTemplates200, Error> & {
	queryKey: QueryKey;
} {
	const queryKey = [
		...LIST_NOTIFICATION_TEMPLATES_QUERY_KEY,
		...(params ? [params] : []),
	];
	const query = useQuery<ListNotificationTemplates200, Error>({
		queryKey,
		queryFn: () => listMockNotificationTemplates(params),
		enabled,
	});

	return { ...query, queryKey };
}
