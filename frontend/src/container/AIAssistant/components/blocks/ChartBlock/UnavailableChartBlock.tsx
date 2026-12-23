import ChartUnavailable from '../../NozChart/ChartUnavailable';

export default function UnavailableChartBlock(): JSX.Element {
	return (
		<ChartUnavailable
			title="This chart is unavailable"
			description="Noz sent a chart that can’t be drawn. Ask it to try again."
		/>
	);
}
