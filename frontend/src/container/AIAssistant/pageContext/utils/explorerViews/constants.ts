import { KnownDataSignalDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { PANEL_TYPES } from 'constants/queryBuilder';

import { toAIRowsQuery, toAITableParams } from './aiObservability';
import { toLogsRowsQuery } from './logs';
import { toTracesRowsQuery, toTracesTableParams } from './traces';
import type { ExplorerView } from './types';

/** The view each explorer sends; the AI explorer is a traces explorer whose query type marks it AI. */
export const EXPLORER_VIEWS: Record<
	SavedviewtypesSourceDTO,
	ExplorerView | null
> = {
	[SavedviewtypesSourceDTO.logs]: {
		key: KnownDataViewKeyDTO.log_explorer,
		signal: KnownDataSignalDTO.logs,
		columnPanels: [PANEL_TYPES.LIST],
		rowsQuery: toLogsRowsQuery,
	},
	[SavedviewtypesSourceDTO.traces]: {
		key: KnownDataViewKeyDTO.trace_explorer,
		signal: KnownDataSignalDTO.traces,
		columnPanels: [PANEL_TYPES.LIST],
		timestampPanels: [PANEL_TYPES.LIST],
		rowsQuery: toTracesRowsQuery,
		tableParams: toTracesTableParams,
	},
	[SavedviewtypesSourceDTO.ai_observability]: {
		key: KnownDataViewKeyDTO.trace_explorer,
		signal: KnownDataSignalDTO.traces,
		columnPanels: [PANEL_TYPES.LIST, PANEL_TYPES.TRACE],
		timestampPanels: [PANEL_TYPES.LIST],
		rowsQuery: toAIRowsQuery,
		tableParams: toAITableParams,
	},
	[SavedviewtypesSourceDTO.metrics]: {
		key: KnownDataViewKeyDTO.metric_chart,
		signal: KnownDataSignalDTO.metrics,
		panelType: PANEL_TYPES.TIME_SERIES,
	},
	[SavedviewtypesSourceDTO.meter]: {
		key: KnownDataViewKeyDTO.metric_chart,
		signal: KnownDataSignalDTO.metrics,
		panelType: PANEL_TYPES.BAR,
	},
	[SavedviewtypesSourceDTO.audit]: null,
};
