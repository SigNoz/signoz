import { useMemo } from 'react';

import ChartLoader from '../NozChart/ChartLoader';
import ChartUnavailable from '../NozChart/ChartUnavailable';
import NozChart from '../NozChart/NozChart';

import type { SavedPanelCall } from './types';
import { useSavedPanelDashboard } from './useSavedPanelDashboard';
import { toChartSpec } from './utils';

interface SavedPanelChartProps {
	id: string;
	call: SavedPanelCall;
}

export default function SavedPanelChart({
	id,
	call,
}: SavedPanelChartProps): JSX.Element {
	const { spec, isLoading } = useSavedPanelDashboard(call.input);
	const chart = useMemo(
		() => (spec ? toChartSpec(id, call, spec) : null),
		[id, call, spec],
	);

	if (isLoading) {
		return <ChartLoader />;
	}

	if (!chart) {
		return (
			<ChartUnavailable
				title="This panel is unavailable"
				description="It was removed, or you don’t have access to its dashboard."
			/>
		);
	}

	return <NozChart chart={chart} />;
}
