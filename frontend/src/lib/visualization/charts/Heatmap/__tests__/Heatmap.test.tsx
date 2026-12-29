import type React from 'react';
import type { LegendItem } from 'lib/uPlotV2/config/types';
import { render, screen, userEvent, within } from 'tests/test-utils';
import {
	DEFAULT_COLOR_RAMP_OPTIONS,
	resolveExtremeColor,
} from 'lib/visualization/colorRamp/colorScale';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import { HeatmapSeries } from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import {
	ColorRampMode,
	ColorRampScale,
} from 'lib/visualization/colorRamp/types';

import type { HeatmapBoxSelection } from 'lib/visualization/charts/types';
import type uPlot from 'uplot';

import Heatmap from '../Heatmap';

// The shared Legend virtualises its items; render them all so they are queryable.
jest.mock('react-virtuoso', () => ({
	VirtuosoGrid: ({
		data,
		itemContent,
	}: {
		data: LegendItem[];
		itemContent: (index: number, item: LegendItem) => React.ReactNode;
	}): JSX.Element => (
		<div>
			{data.map((item, index) => (
				<div key={item.seriesIndex}>{itemContent(index, item)}</div>
			))}
		</div>
	),
}));

const BUCKETS = [128, 256, 1024];
const STEP = 60;

/** Two groups whose counts sum to a peak of 1,204 in the combined view. */
const SERIES: HeatmapSeries[] = [
	{
		label: 'service.name=cart',
		points: [
			{ timestamp: 1000, counts: [1, 4, 7, 10] },
			{ timestamp: 1060, counts: [2, null, 8, 11] },
			{ timestamp: 1120, counts: [3, 6, 9, 1200] },
		],
	},
	{
		label: 'service.name=checkout',
		points: [{ timestamp: 1120, counts: [0, 0, 0, 4] }],
	},
];

function renderHeatmap(
	props: Partial<React.ComponentProps<typeof Heatmap>> = {},
): ReturnType<typeof render> {
	return render(
		<Heatmap
			id="panel-1"
			buckets={BUCKETS}
			step={STEP}
			series={SERIES}
			width={800}
			height={400}
			isDarkMode
			data-testid="heatmap"
			{...props}
		/>,
	);
}

describe('Heatmap', () => {
	it('renders the plot container', () => {
		renderHeatmap();

		expect(screen.getByTestId('heatmap')).toBeInTheDocument();
	});

	it('starts the default log colour bar at its floor, not at 0', () => {
		renderHeatmap();

		expect(screen.getByTestId('color-bar')).toBeInTheDocument();
		expect(screen.getByText('1')).toBeInTheDocument();
		expect(screen.queryByText('0')).not.toBeInTheDocument();
		expect(screen.getByText('1,204')).toBeInTheDocument();
	});

	it('labels an all-zero log colour bar 0 to 0, as its cells are drawn', () => {
		renderHeatmap({
			series: [
				{
					label: 'service.name=cart',
					points: [{ timestamp: 1000, counts: [0, 0, 0, 0] }],
				},
			],
		});

		expect(screen.getAllByText('0')).toHaveLength(2);
		expect(screen.queryByText('1')).not.toBeInTheDocument();
	});

	it('starts a linear colour bar at 0', () => {
		renderHeatmap({ colors: { scale: ColorRampScale.Linear } });

		expect(screen.getByText('0')).toBeInTheDocument();
		expect(screen.getByText('1,204')).toBeInTheDocument();
	});

	it('puts the colour bar against the plot, with the legend after it', () => {
		renderHeatmap();

		const bar = screen.getByTestId('color-bar');
		const legend = screen.getByRole('switch', { name: 'service.name=cart' });
		// The bar is the scale key for the grid, so it reads before the controls.
		expect(
			bar.compareDocumentPosition(legend) & Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	it('keeps the colour bar inside the chart column, not below the legend', () => {
		renderHeatmap();

		expect(
			within(screen.getByTestId('chart-layout-content')).getByTestId('color-bar'),
		).toBeInTheDocument();
	});

	it('reports a drag up to the top of a cropped axis as time only', () => {
		const addHook = jest.spyOn(UPlotConfigBuilder.prototype, 'addHook');
		const onBoxSelect = jest.fn() as jest.MockedFunction<
			(selection: HeatmapBoxSelection) => void
		>;
		renderHeatmap({
			onBoxSelect,
			// Only the lowest row holds spans, so the top two are cropped off.
			series: [
				{
					label: '',
					points: [
						{ timestamp: 1000, counts: [1, 0, 0, 0] },
						{ timestamp: 1060, counts: [2, 0, 0, 0] },
					],
				},
			],
		});
		const plot = {
			data: [[1000, 1060]],
			root: document.createElement('div'),
			over: document.createElement('div'),
			// The first column, past both ends of the y axis.
			select: { left: 1000, width: 30, top: -1e9, height: 2e9 },
			posToVal: (position: number, scale: string) =>
				scale === 'x' ? position : -position,
			setSelect: jest.fn(),
		} as Partial<uPlot> as uPlot;
		const config = addHook.mock.contexts[0] as UPlotConfigBuilder;
		const { hooks } = config.getConfig();
		addHook.mockRestore();

		hooks?.init?.forEach((hook) => hook?.(plot, {} as uPlot.Options, []));
		hooks?.setSelect?.forEach((hook) => hook?.(plot));

		expect(onBoxSelect).toHaveBeenCalledWith({
			startTime: 1_000_000,
			endTime: 1_060_000,
			lowerBound: null,
			upperBound: null,
		});
	});

	it('hides the colour bar when the visual map is off', () => {
		renderHeatmap({ showVisualMap: false });

		expect(screen.queryByTestId('color-bar')).not.toBeInTheDocument();
	});

	it('labels the colour bar with an explicit clamp instead of the data range', () => {
		renderHeatmap({ colors: { min: 5, max: 500 } });

		expect(screen.getByText('5')).toBeInTheDocument();
		expect(screen.getByText('500')).toBeInTheDocument();
	});

	it('falls back to the no-data state when the metric has no buckets', () => {
		renderHeatmap({ buckets: [] });

		expect(screen.getByText('No Data')).toBeInTheDocument();
		expect(screen.queryByTestId('color-bar')).not.toBeInTheDocument();
	});

	it('falls back to the no-data state when no columns came back', () => {
		renderHeatmap({ series: [] });

		expect(screen.getByText('No Data')).toBeInTheDocument();
	});
});

describe('Heatmap group legend', () => {
	const CART = 'service.name=cart';
	const CHECKOUT = 'service.name=checkout';

	// The selection persists under the panel id, which every case here shares.
	beforeEach(() => localStorage.clear());

	function legendItem(label: string): HTMLElement {
		return screen.getByRole('switch', { name: label });
	}

	function marker(label: string): HTMLElement {
		return within(legendItem(label)).getByTestId(/^legend-marker-/);
	}

	it('lists the groups, with no combined-view entry', () => {
		renderHeatmap();

		expect(screen.getByText(CART)).toBeInTheDocument();
		expect(screen.getByText(CHECKOUT)).toBeInTheDocument();
		expect(screen.queryByText(/all groups/i)).not.toBeInTheDocument();
	});

	it('enables every group to begin with', () => {
		renderHeatmap();

		expect(legendItem(CART)).toHaveAttribute('aria-checked', 'true');
		expect(legendItem(CHECKOUT)).toHaveAttribute('aria-checked', 'true');
	});

	it('isolates a group when its label is clicked', async () => {
		renderHeatmap();

		await userEvent.click(screen.getByText(CART));

		expect(legendItem(CART)).toHaveAttribute('aria-checked', 'true');
		expect(legendItem(CHECKOUT)).toHaveAttribute('aria-checked', 'false');
	});

	it('restores every group when the isolated label is clicked again', async () => {
		renderHeatmap();

		await userEvent.click(screen.getByText(CART));
		await userEvent.click(screen.getByText(CART));

		expect(legendItem(CHECKOUT)).toHaveAttribute('aria-checked', 'true');
	});

	it('excludes just one group when its marker is clicked', async () => {
		renderHeatmap();

		await userEvent.click(marker(CHECKOUT));

		expect(legendItem(CHECKOUT)).toHaveAttribute('aria-checked', 'false');
		expect(legendItem(CART)).toHaveAttribute('aria-checked', 'true');
	});

	it('gives every marker the top of the palette, whatever the group"s counts', () => {
		renderHeatmap();
		// The DOM lowercases hex; the palette is built uppercase.
		const extreme = resolveExtremeColor({
			options: DEFAULT_COLOR_RAMP_OPTIONS,
			isDarkMode: true,
			seriesColor: DEFAULT_COLOR_RAMP_OPTIONS.fill,
		}).toLowerCase();

		// cart peaks at 1200 and checkout at 4, which the marker does not report.
		expect(marker(CART).style.borderColor.toLowerCase()).toBe(extreme);
		expect(marker(CHECKOUT).style.borderColor.toLowerCase()).toBe(extreme);
	});

	it('gives every marker the solid fill in opacity mode', () => {
		renderHeatmap({
			colors: { mode: ColorRampMode.Opacity, fill: '#e5484d' },
		});

		// A partially transparent marker is hard to read against the panel.
		expect(marker(CART).style.borderColor).toBe(
			marker(CHECKOUT).style.borderColor,
		);
		expect(marker(CART).style.borderColor).not.toBe('');
	});

	it('shows the legend for a single group, which names what the grid plots', () => {
		renderHeatmap({ series: [SERIES[0]] });

		expect(screen.getByText(CART)).toBeInTheDocument();
	});

	it('hides the legend when asked', () => {
		renderHeatmap({ showLegend: false });

		expect(screen.queryByText(CART)).not.toBeInTheDocument();
	});
});
