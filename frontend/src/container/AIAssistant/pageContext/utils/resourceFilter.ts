import type { DataViewDTO } from '@signozhq/noz-client';
import { convertFiltersToExpression } from 'components/QueryBuilderV2/utils';
import type { IResourceAttribute } from 'hooks/useResourceAttribute/types';
import { resourceAttributesToTracesFilterItems } from 'hooks/useResourceAttribute/utils';

import { toViewFilter } from './listViews';

export function toResourceViewFilter(
	resourceFilters: IResourceAttribute[],
): DataViewDTO['filter'] {
	const { expression } = convertFiltersToExpression({
		items: resourceAttributesToTracesFilterItems(resourceFilters),
		op: 'AND',
	});
	return toViewFilter(expression);
}
