import { getUPlotChartData } from 'lib/uPlotLib/utils/getUplotChartData';
import { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';
import uPlot from 'uplot';

// a value panel gets a scalar response, which has no series, only a table row
export function getValuePanelData(
	payload: MetricRangePayloadProps | undefined,
): uPlot.AlignedData {
	const seriesData = getUPlotChartData(payload);
	if (seriesData?.[0]?.length > 0) {
		return seriesData;
	}
	const cells = Object.values(
		payload?.data?.newResult?.data?.result?.[0]?.table?.rows?.[0]?.data || {},
	);
	return [[0], cells];
}
