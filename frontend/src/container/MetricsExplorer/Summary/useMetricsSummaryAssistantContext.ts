import {
	DataShapeDTO,
	SortDirectionDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import {
	type MetricsexplorertypesTreemapModeDTO,
	type Querybuildertypesv5OrderByDTO,
	Querybuildertypesv5OrderDirectionDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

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
			const filter = filterExpression
				? { expression: filterExpression }
				: undefined;
			const sortField = orderBy.key?.name;
			return {
				dataViews: [
					{
						key: KnownDataViewKeyDTO.metric_list,
						shape: DataShapeDTO.table,
						signal: KnownDataSignalDTO.metrics,
						filter,
						sort: sortField
							? [
									{
										field: { name: sortField },
										direction:
											orderBy.direction === Querybuildertypesv5OrderDirectionDTO.asc
												? SortDirectionDTO.asc
												: SortDirectionDTO.desc,
									},
								]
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
