import { useMemo } from 'react';
import type { ResizeTableColumn } from 'components/ResizeTable';
import { QueryParams } from 'constants/query';
import { useAppSearchParam } from 'lib/router/useAppSearchParam';
import type { ServicesList } from 'types/api/metrics/getService';

import { getColumns } from './ServiceColumn';

/** Rebuilt only when the resource filter changes, the one param row links carry. */
export function useServiceColumns(
	isMetricData: boolean,
): ResizeTableColumn<ServicesList>[] {
	const resourceAttributes = useAppSearchParam(QueryParams.resourceAttributes);

	return useMemo(() => {
		const params = new URLSearchParams();
		if (resourceAttributes) {
			params.set(QueryParams.resourceAttributes, resourceAttributes);
		}
		return getColumns(params.toString(), isMetricData);
	}, [resourceAttributes, isMetricData]);
}
