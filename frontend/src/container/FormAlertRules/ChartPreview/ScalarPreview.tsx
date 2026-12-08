import { UseQueryResult } from 'react-query';
import { PANEL_TYPES } from 'constants/queryBuilder';
import GridTableComponent from 'container/WidgetCard/Panels/TablePanel';
import { GRID_TABLE_CONFIG } from 'container/WidgetCard/Panels/TablePanel/config';
import GridValueComponent from 'container/WidgetCard/Panels/ValuePanel';
import { getUPlotChartData } from 'lib/uPlotLib/utils/getUplotChartData';
import { MetricQueryRangeSuccessResponse } from 'types/api/metrics/getQueryRange';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { QueryDataV3 } from 'types/api/widgets/getQuery';
import { ThresholdProps } from 'types/api/widgets/threshold';

interface ScalarPreviewProps {
	panelType: PANEL_TYPES;
	query: Query;
	queryResponse: UseQueryResult<MetricQueryRangeSuccessResponse, Error>;
	yAxisUnit: string;
	thresholds: ThresholdProps[];
}

// The dashboard's table and number panels, fed the one table of a scalar result.
function ScalarPreview({
	panelType,
	query,
	queryResponse,
	yAxisUnit,
	thresholds,
}: ScalarPreviewProps): JSX.Element {
	const payload = queryResponse.data?.payload;

	if (panelType === PANEL_TYPES.TABLE) {
		// GridTableComponent reads the table it is handed, whatever its data prop declares
		const table = (payload?.data?.result?.[0]?.table ??
			[]) as unknown as QueryDataV3[];
		return (
			<GridTableComponent
				data={table}
				query={query}
				sticky
				panelType={PANEL_TYPES.TABLE}
				{...GRID_TABLE_CONFIG}
			/>
		);
	}

	const seriesData = getUPlotChartData(payload);
	const cells = Object.values(
		payload?.data?.newResult?.data?.result?.[0]?.table?.rows?.[0]?.data || {},
	);
	// a number panel gets a scalar response, which has no series, only a table row
	const data = seriesData?.[0]?.length > 0 ? seriesData : [[0], cells];

	return (
		<GridValueComponent
			data={data}
			yAxisUnit={yAxisUnit}
			thresholds={thresholds}
			queryResponse={queryResponse}
		/>
	);
}

export default ScalarPreview;
