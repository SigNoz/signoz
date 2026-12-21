import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import {
	getActiveBuilder,
	getBuilderSlotKeyForQueryType,
	replaceBuilderBySlotKey,
} from 'lib/query/builderSlot';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { EXPLORER_VIEWS } from '../constants';
import type { ExplorerView } from '../types';

export function viewOf(source: SavedviewtypesSourceDTO): ExplorerView {
	const view = EXPLORER_VIEWS[source];
	if (!view) {
		throw new Error(`No explorer view for ${source}`);
	}
	return view;
}

export const EXPRESSION =
	"service.name = 'checkout' AND severity_text = 'ERROR'";

export function sortedBy(
	query: Query,
	columnName: string,
	order: string,
): Query {
	const builder = getActiveBuilder(query);
	return replaceBuilderBySlotKey(
		query,
		getBuilderSlotKeyForQueryType(query.queryType),
		{
			...builder,
			queryData: builder.queryData.map((data) => ({
				...data,
				orderBy: [{ columnName, order }],
			})),
		},
	);
}

export function withFilter(query: Query): Query {
	return {
		...query,
		builder: {
			...query.builder,
			queryData: query.builder.queryData.map((data) => ({
				...data,
				filter: { expression: EXPRESSION },
			})),
		},
	};
}
