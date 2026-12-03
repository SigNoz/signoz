import {
	type DataViewDTO,
	type FieldRefDTO,
	type SavedViewRefDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import { mapPanelTypeToRequestType } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import type { TelemetryFieldKey } from 'api/v5/v5';
import type { PANEL_TYPES } from 'constants/queryBuilder';
import { mapCompositeQueryFromQuery } from 'lib/newQueryBuilder/queryBuilderMappers/mapCompositeQueryFromQuery';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { toDataShape } from './dataShapes';

interface ExplorerView {
	key: string;
	signal?: string;
}

interface ExplorerDataViewInput {
	view: ExplorerView;
	panelType: PANEL_TYPES;
	stagedQuery: Query | null;
	visibleFields?: FieldRefDTO[];
	savedView?: SavedViewRefDTO;
}

/** The view each explorer sends; the AI explorer is a traces explorer whose query type marks it AI. */
export const EXPLORER_VIEWS: Partial<
	Record<SavedviewtypesSourceDTO, ExplorerView>
> = {
	[SavedviewtypesSourceDTO.logs]: {
		key: KnownDataViewKeyDTO.log_explorer,
		signal: KnownDataSignalDTO.logs,
	},
	[SavedviewtypesSourceDTO.traces]: {
		key: KnownDataViewKeyDTO.trace_explorer,
		signal: KnownDataSignalDTO.traces,
	},
	[SavedviewtypesSourceDTO.ai_observability]: {
		key: KnownDataViewKeyDTO.trace_explorer,
		signal: KnownDataSignalDTO.traces,
	},
	[SavedviewtypesSourceDTO.metrics]: {
		key: KnownDataViewKeyDTO.metric_chart,
		signal: KnownDataSignalDTO.metrics,
	},
};

/** The explorer's view as the user sees it; the query is the one that ran, not unrun edits. */
export function toExplorerDataView({
	view,
	panelType,
	stagedQuery,
	visibleFields,
	savedView,
}: ExplorerDataViewInput): DataViewDTO {
	const queries = stagedQuery
		? mapCompositeQueryFromQuery(stagedQuery, panelType).queries
		: undefined;
	return {
		key: view.key,
		shape: toDataShape(panelType),
		signal: view.signal,
		focused: true,
		query: queries?.length
			? {
					compositeQuery: { queries },
					requestType: mapPanelTypeToRequestType(panelType) || undefined,
				}
			: undefined,
		visibleFields,
		savedView,
	};
}

export function toVisibleFields(columns: TelemetryFieldKey[]): FieldRefDTO[] {
	return columns.map(({ name, fieldContext }) =>
		fieldContext ? { name, fieldContext } : { name },
	);
}
