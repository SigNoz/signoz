import { getPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/registry';

import ChartFrame from './ChartFrame';
import { CHART_FRAME_SIZE } from './constants';
import NozChartContent from './NozChartContent';
import type { NozChartSpec } from './types';

interface NozChartProps {
	chart: NozChartSpec;
}

/** A dashboard panel drawn in a reply. Import it lazily: it brings every panel renderer with it. */
export default function NozChart({ chart }: NozChartProps): JSX.Element | null {
	const { kind } = chart.panel.spec.plugin;
	const definition = getPanelDefinition(kind);

	if (definition.mode === 'static') {
		return null;
	}

	return (
		<ChartFrame size={CHART_FRAME_SIZE[kind]} testId={`noz-chart-${chart.id}`}>
			<NozChartContent chart={chart} definition={definition} />
		</ChartFrame>
	);
}
