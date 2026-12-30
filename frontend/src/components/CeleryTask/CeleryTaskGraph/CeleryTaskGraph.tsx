import { useCallback, useMemo } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useDispatch } from 'react-redux';
import { navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import { QueryParams } from 'constants/query';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { ViewMenuAction } from 'container/WidgetCard/config';
import GridCard from 'container/WidgetCard/Card';
import { Card } from 'container/WidgetCard/styles';
import { useIsDarkMode } from 'hooks/useDarkMode';
import useUrlQuery from 'hooks/useUrlQuery';
import { RowData } from 'lib/query/createTableColumnsFromQuery';
import { getStartAndEndTimesInMilliseconds } from 'pages/MessagingQueues/MessagingQueuesUtils';
import { UpdateTimeInterval } from 'store/actions';
import { Widgets } from 'types/api/widgets/widget';
import { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';
import { buildUrl } from 'lib/urlParams/url';
import { getUnstableCurrentUrl } from 'utils/getUnstableCurrentUrl';

import { CaptureDataProps } from '../CeleryTaskDetail/CeleryTaskDetail';
import {
	applyCeleryFilterOnWidgetData,
	getFiltersFromQueryParams,
} from '../CeleryUtils';
import {
	celeryTimeSeriesTablesWidgetData,
	getClickedSeries,
} from './CeleryTaskGraphUtils';

function CeleryTaskGraph({
	widgetData,
	onClick,
	getGraphData,
	queryEnabled,
	rightPanelTitle,
	panelType,
	openTracesButton,
	onOpenTraceBtnClick,
	applyCeleryTaskFilter,
	customErrorMessage,
	start,
	end,
	checkIfDataExists,
	analyticsEvent,
}: {
	widgetData: Widgets;
	onClick?: (task: CaptureDataProps) => void;
	getGraphData?: (graphData?: MetricRangePayloadProps['data']) => void;
	queryEnabled: boolean;
	rightPanelTitle?: string;
	panelType?: PANEL_TYPES;
	openTracesButton?: boolean;
	onOpenTraceBtnClick?: (record: RowData) => void;
	applyCeleryTaskFilter?: boolean;
	customErrorMessage?: string;
	start?: number;
	end?: number;
	checkIfDataExists?: (isDataAvailable: boolean) => void;
	analyticsEvent?: string;
}): JSX.Element {
	const { pathname } = useAppLocation();
	const dispatch = useDispatch();
	const urlQuery = useUrlQuery();
	const isDarkMode = useIsDarkMode();

	const selectedFilters = useMemo(
		() =>
			getFiltersFromQueryParams(
				QueryParams.taskName,
				urlQuery,
				'celery.task_name',
			),
		[urlQuery],
	);

	const updatedWidgetData = useMemo(
		() => applyCeleryFilterOnWidgetData(selectedFilters || [], widgetData),
		[selectedFilters, widgetData],
	);

	const onDragSelect = useCallback(
		(start: number, end: number) => {
			const startTimestamp = Math.trunc(start);
			const endTimestamp = Math.trunc(end);

			const url = getUnstableCurrentUrl();
			url.query.set(QueryParams.startTime, startTimestamp.toString());
			url.query.set(QueryParams.endTime, endTimestamp.toString());
			const generatedUrl = buildUrl(pathname, url);
			navigate(generatedUrl);

			if (startTimestamp !== endTimestamp) {
				dispatch(UpdateTimeInterval('custom', [startTimestamp, endTimestamp]));
			}
		},
		[dispatch, pathname, urlQuery],
	);

	return (
		<Card
			isDarkMode={isDarkMode}
			$panelType={PANEL_TYPES.TIME_SERIES || panelType}
			className="celery-task-graph"
		>
			<GridCard
				widget={applyCeleryTaskFilter ? updatedWidgetData : widgetData}
				headerMenuList={[...ViewMenuAction]}
				onDragSelect={onDragSelect}
				onClickHandler={(
					xValue,
					_yValue,
					_mouseX,
					_mouseY,
					data,
					queryData,
				): void => {
					const clickedSeries = getClickedSeries(data, queryData);
					if (!clickedSeries) {
						return;
					}
					const { entity, value } = clickedSeries;
					const { start, end } = getStartAndEndTimesInMilliseconds(xValue);

					const widgetData = celeryTimeSeriesTablesWidgetData(
						entity,
						value,
						rightPanelTitle || '',
					);

					onClick?.({
						entity,
						value,
						timeRange: [start, end],
						widgetData,
					});
				}}
				getGraphData={getGraphData}
				isQueryEnabled={queryEnabled}
				openTracesButton={openTracesButton}
				onOpenTraceBtnClick={onOpenTraceBtnClick}
				customErrorMessage={customErrorMessage}
				start={start}
				end={end}
				dataAvailable={checkIfDataExists}
				analyticsEvent={analyticsEvent}
			/>
		</Card>
	);
}

CeleryTaskGraph.defaultProps = {
	getGraphData: undefined,
	onClick: undefined,
	rightPanelTitle: undefined,
	panelType: PANEL_TYPES.TIME_SERIES,
	openTracesButton: false,
	onOpenTraceBtnClick: undefined,
	applyCeleryTaskFilter: false,
	customErrorMessage: undefined,
	start: undefined,
	end: undefined,
	checkIfDataExists: undefined,
	analyticsEvent: undefined,
};

export default CeleryTaskGraph;
