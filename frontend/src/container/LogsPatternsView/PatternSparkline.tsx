import { Color } from '@signozhq/design-tokens';
import Uplot from 'components/Uplot';

import { PatternRow } from './types';

import styles from './LogsPatternsView.module.scss';

const WIDTH = 120;
const HEIGHT = 24;

const OPTIONS: uPlot.Options = {
	width: WIDTH,
	height: HEIGHT,
	legend: { show: false },
	cursor: { show: false },
	padding: [2, 0, 2, 0],
	scales: {
		x: { time: false },
		y: { range: (_u, _min, max): uPlot.Range.MinMax => [0, Math.max(max, 1)] },
	},
	series: [
		{},
		{
			stroke: Color.BG_ROBIN_500,
			fill: 'rgba(78, 116, 248, 0.20)',
			width: 1.2,
			points: { show: false },
		},
	],
	axes: [{ show: false }, { show: false }],
};

interface PatternSparklineProps {
	trend: PatternRow['trend'];
	testId: string;
}

function PatternSparkline({
	trend,
	testId,
}: PatternSparklineProps): JSX.Element {
	return (
		<div className={styles.sparkline} data-testid={testId}>
			<Uplot data={trend} options={OPTIONS} />
		</div>
	);
}

export default PatternSparkline;
