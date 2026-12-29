import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import { render, screen } from 'tests/test-utils';

import DurationHeatmap from '../DurationHeatmap';
import type { UseDurationHeatmapReturn } from '../types';
import { useDurationHeatmap } from '../useDurationHeatmap';

jest.mock('hooks/useDimensions', () => ({
	useResizeObserver: (): { width: number; height: number } => ({
		width: 800,
		height: 200,
	}),
}));

jest.mock('../useDurationHeatmap', () => ({
	useDurationHeatmap: jest.fn(),
}));

const LOADED: UseDurationHeatmapReturn = {
	buckets: [1_000_000, 2_000_000],
	series: [
		{ label: '', points: [{ timestamp: 1_700_000_000, counts: [3, 1, 0] }] },
	],
	step: 60,
	minTimeScale: 1_700_000_000,
	maxTimeScale: 1_700_000_060,
	isLoading: false,
	isError: false,
	emptyMessage: 'No spans in this time range.',
};

function renderWith(state: Partial<UseDurationHeatmapReturn>): void {
	jest.mocked(useDurationHeatmap).mockReturnValue({ ...LOADED, ...state });
	render(<DurationHeatmap />);
}

describe('DurationHeatmap', () => {
	it('shows a spinner while it loads', () => {
		renderWith({ isLoading: true });

		expect(
			screen.getByTestId('traces-duration-heatmap-loading'),
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('traces-duration-heatmap-chart'),
		).not.toBeInTheDocument();
	});

	it('draws the grid once it has data', () => {
		renderWith({});

		expect(
			screen.getByTestId('traces-duration-heatmap-chart'),
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('traces-duration-heatmap-empty'),
		).not.toBeInTheDocument();
	});

	it('drags a box across time and duration', () => {
		const addHook = jest.spyOn(UPlotConfigBuilder.prototype, 'addHook');
		renderWith({});
		const config = addHook.mock.contexts[0] as UPlotConfigBuilder;
		addHook.mockRestore();

		expect(config.getConfig().cursor?.drag).toMatchObject({ x: true, y: true });
	});

	it('says the heatmap failed when the request fails', () => {
		renderWith({ isError: true });

		expect(screen.getByTestId('traces-duration-heatmap-empty')).toHaveTextContent(
			'Could not load the duration heatmap.',
		);
		expect(
			screen.queryByTestId('traces-duration-heatmap-chart'),
		).not.toBeInTheDocument();
	});

	it('shows the empty message when there is no grid', () => {
		renderWith({ series: [] });

		expect(screen.getByTestId('traces-duration-heatmap-empty')).toHaveTextContent(
			'No spans in this time range.',
		);
	});
});
