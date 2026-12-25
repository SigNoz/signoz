import { useCallback } from 'react';
import { updateTimeInterval } from 'store/globalTime/globalTimeStore';
import { navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import { QueryParams } from 'constants/query';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { ViewMenuAction } from 'container/WidgetCard/config';
import GridCard from 'container/WidgetCard/Card';
import { useIsDarkMode } from 'hooks/useDarkMode';
import useUrlQuery from 'hooks/useUrlQuery';
import { Widgets } from 'types/api/widgets/widget';

import './MetricPage.styles.scss';
import PanelCard from 'container/WidgetCard/PanelCard';

const DEFAULT_CHECK_IF_DATA_EXISTS = (): void => {};

function MetricPageGridGraph({
	widgetData,
	checkIfDataExists = DEFAULT_CHECK_IF_DATA_EXISTS,
}: {
	widgetData: Widgets;
	checkIfDataExists?: (isDataAvailable: boolean) => void;
}): JSX.Element {
	const { pathname } = useAppLocation();
	const urlQuery = useUrlQuery();
	const isDarkMode = useIsDarkMode();

	const onDragSelect = useCallback(
		(start: number, end: number) => {
			const startTimestamp = Math.trunc(start);
			const endTimestamp = Math.trunc(end);

			urlQuery.set(QueryParams.startTime, startTimestamp.toString());
			urlQuery.set(QueryParams.endTime, endTimestamp.toString());
			const generatedUrl = `${pathname}?${urlQuery.toString()}`;
			navigate(generatedUrl);

			if (startTimestamp !== endTimestamp) {
				updateTimeInterval('custom', [startTimestamp, endTimestamp]);
			}
		},
		[pathname, urlQuery],
	);

	return (
		<PanelCard
			isDarkMode={isDarkMode}
			$panelType={PANEL_TYPES.TIME_SERIES}
			className="metric-graph"
		>
			<GridCard
				widget={widgetData}
				headerMenuList={[...ViewMenuAction]}
				onDragSelect={onDragSelect}
				dataAvailable={checkIfDataExists}
			/>
		</PanelCard>
	);
}

export default MetricPageGridGraph;
