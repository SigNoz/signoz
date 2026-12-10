import GridValueComponent from 'container/WidgetCard/Panels/ValuePanel';
import { getValuePanelData } from 'container/WidgetCard/Panels/ValuePanel/utils';

import { PanelWrapperProps } from 'container/WidgetCard/Panels/panelWrapper.types';

function ValuePanelWrapper({
	widget,
	queryResponse,
	enableDrillDown = false,
}: PanelWrapperProps): JSX.Element {
	const { yAxisUnit, thresholds } = widget;

	return (
		<GridValueComponent
			data={getValuePanelData(queryResponse?.data?.payload)}
			yAxisUnit={yAxisUnit}
			thresholds={thresholds}
			widget={widget}
			queryResponse={queryResponse}
			contextLinks={widget.contextLinks}
			enableDrillDown={enableDrillDown}
		/>
	);
}

export default ValuePanelWrapper;
