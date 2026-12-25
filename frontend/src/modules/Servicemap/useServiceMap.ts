import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import getDependencyGraph, {
	ServicesMapItem,
} from 'api/v1/dependencyGraph/get';
import { IResourceAttribute } from 'hooks/useResourceAttribute/types';
import { convertRawQueriesToTraceSelectedTags } from 'hooks/useResourceAttribute/utils';
import { ParsedTimeRange } from 'store/globalTime/types';

const LAST_ITEMS_KEY = ['serviceMapLastItems'];

export function useServiceMap(
	globalTime: ParsedTimeRange,
	queries: IResourceAttribute[],
): ServicesMapItem[] | undefined {
	const queryClient = useQueryClient();
	const payload = {
		start: `${globalTime.minTime}`,
		end: `${globalTime.maxTime}`,
		tags: convertRawQueriesToTraceSelectedTags(queries),
	};

	const { data, refetch } = useQuery({
		queryKey: ['serviceMap', payload],
		queryFn: async () => {
			const items = await getDependencyGraph(payload);
			queryClient.setQueryData(LAST_ITEMS_KEY, items);
			return items;
		},
		retry: false,
		refetchOnReconnect: false,
	});

	// The last items stay on screen while a new range loads or after it fails.
	const { data: lastItems } = useQuery<ServicesMapItem[]>({
		queryKey: LAST_ITEMS_KEY,
		enabled: false,
		gcTime: Infinity,
	});

	// A refresh of a fixed range changes `globalTime` but not the query key.
	useEffect(() => {
		void refetch({ cancelRefetch: false });
	}, [globalTime, refetch]);

	return data ?? lastItems;
}
