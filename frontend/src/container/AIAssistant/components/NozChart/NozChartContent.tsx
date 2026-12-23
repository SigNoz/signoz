import { DashboardCursorSync } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import { PanelMode } from 'lib/visualization/panels/types';
import { noop } from 'lodash-es';
import type { RenderableQueryPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelDefinition';
import type { DashboardPreference } from 'pages/DashboardPage/DashboardContainer/Panels/types/rendererProps';
import PanelBody from 'pages/DashboardPage/DashboardContainer/PanelsAndSectionsLayout/Panel/PanelBody/PanelBody';
import PanelHeader from 'pages/DashboardPage/DashboardContainer/PanelsAndSectionsLayout/Panel/PanelHeader/PanelHeader';

import type { NozChartSpec } from './types';
import { useNozChartQuery } from './useNozChartQuery';

const NO_CURSOR_SYNC: DashboardPreference = {
	syncMode: DashboardCursorSync.None,
};

interface NozChartContentProps {
	chart: NozChartSpec;
	definition: RenderableQueryPanelDefinition;
}

export default function NozChartContent({
	chart,
	definition,
}: NozChartContentProps): JSX.Element {
	const { id, panel } = chart;
	const { data, isFetching, error, refetch } = useNozChartQuery(
		chart,
		definition.queryCapabilities,
	);

	return (
		<>
			<PanelHeader
				mode="query"
				panelId={id}
				panel={panel}
				data={data}
				isFetching={isFetching}
				error={error}
				warning={data.response?.data?.warning}
				hideActions
			/>
			<PanelBody
				Renderer={definition.Renderer}
				panel={panel}
				panelId={id}
				data={data}
				isFetching={isFetching}
				error={error}
				refetch={refetch}
				onDragSelect={noop}
				dashboardPreference={NO_CURSOR_SYNC}
				// The view mode would save this chart's hidden series to localStorage.
				panelMode={PanelMode.DASHBOARD_EDIT}
				enableDrillDown={false}
			/>
		</>
	);
}
