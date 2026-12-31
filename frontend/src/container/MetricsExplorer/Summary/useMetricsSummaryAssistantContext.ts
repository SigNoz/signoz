import {
	DataShapeDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import type {
	MetricsexplorertypesTreemapModeDTO,
	Querybuildertypesv5OrderByDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import {
	toViewFilter,
	toViewSort,
} from 'container/AIAssistant/pageContext/utils/listViews';

interface MetricsSummaryAssistantContext {
	/** The filter that ran, not the text still being typed. */
	filterExpression: string;
	orderBy: Querybuildertypesv5OrderByDTO;
	page: number;
	pageSize: number;
	treemapMode: MetricsexplorertypesTreemapModeDTO;
}

/** Adds the metric table and treemap; the model lists metrics itself, so no query. */
export function useMetricsSummaryAssistantContext({
	filterExpression,
	orderBy,
	page,
	pageSize,
	treemapMode,
}: MetricsSummaryAssistantContext): void {
	useAssistantContext({
		state: () => {
			const filter = toViewFilter(filterExpression);
			const sortField = orderBy.key?.name;
			return {
				dataViews: [
					{
						key: KnownDataViewKeyDTO.metric_list,
						shape: DataShapeDTO.table,
						signal: KnownDataSignalDTO.metrics,
						filter,
						sort: sortField
							? toViewSort(sortField, orderBy.direction ?? 'desc')
							: undefined,
						pagination: { page, pageSize },
					},
					{
						key: KnownDataViewKeyDTO.metric_proportion,
						shape: DataShapeDTO.treemap,
						signal: KnownDataSignalDTO.metrics,
						filter,
						settings: [{ name: 'size_by', value: treemapMode }],
					},
				],
			};
		},
	});
}
