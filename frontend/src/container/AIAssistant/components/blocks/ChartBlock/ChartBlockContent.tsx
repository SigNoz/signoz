import { useId, useMemo } from 'react';

import NozChart from '../../NozChart/NozChart';

import UnavailableChartBlock from './UnavailableChartBlock';
import { toChartSpec } from './utils';

interface ChartBlockContentProps {
	data: unknown;
}

export default function ChartBlockContent({
	data,
}: ChartBlockContentProps): JSX.Element {
	const id = useId();
	const chart = useMemo(() => toChartSpec(id, data), [id, data]);

	return chart ? <NozChart chart={chart} /> : <UnavailableChartBlock />;
}
